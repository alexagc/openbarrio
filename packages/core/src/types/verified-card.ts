import { Type, Static } from '@sinclair/typebox';
import type { PropertyAuditReport } from './audit.js';
import { isNonResidentialCadastralUse } from './substandard-housing.js';

export const AGENCY_VERIFICATION_CRITERIA_VERSION = '1.0.0';

export const VerificationCriterionIdSchema = Type.Union([
  Type.Literal('cadastral_surface_match'),
  Type.Literal('residential_use_integrity'),
  Type.Literal('valid_energy_certificate'),
  Type.Literal('stressed_zone_rent_disclosure'),
  Type.Literal('immutable_dossier_link'),
]);

export type VerificationCriterionId = Static<typeof VerificationCriterionIdSchema>;

export const VerificationCriterionStatusSchema = Type.Union([
  Type.Literal('pass'),
  Type.Literal('fail'),
  Type.Literal('not_applicable'),
]);

export type VerificationCriterionStatus = Static<typeof VerificationCriterionStatusSchema>;

export const VerificationCriterionResultSchema = Type.Object({
  id: VerificationCriterionIdSchema,
  passed: Type.Boolean(),
  status: VerificationCriterionStatusSchema,
  officialValue: Type.String(),
  declaredValue: Type.Optional(Type.String()),
  legalReference: Type.String(),
  reason: Type.String(),
});

export type VerificationCriterionResult = Static<typeof VerificationCriterionResultSchema>;

export const VerifiedCardSealStatusSchema = Type.Union([
  Type.Literal('VERIFIED'),
  Type.Literal('INCOMPLETE'),
  Type.Literal('DISCREPANCY'),
]);

export type VerifiedCardSealStatus = Static<typeof VerifiedCardSealStatusSchema>;

export const VerifiedCardQuerySchema = Type.Object({
  declaredSurfaceM2: Type.Optional(Type.Number({ minimum: 1, maximum: 100000 })),
  declaredUse: Type.Optional(Type.String({ minLength: 1, maxLength: 60 })),
  isRental: Type.Optional(Type.Boolean()),
  disclosedSerpaviRange: Type.Optional(Type.Boolean()),
});

export type VerifiedCardQuery = Static<typeof VerifiedCardQuerySchema>;

export const VerifiedAgencyCardSchema = Type.Object({
  refcat: Type.String({ pattern: '^[0-9A-Za-z]{14,20}$' }),
  generatedAt: Type.String(),
  criteriaVersion: Type.String(),
  sealStatus: VerifiedCardSealStatusSchema,
  sealEarned: Type.Boolean(),
  nonPurchasableNotice: Type.Literal(true),
  criteria: Type.Array(VerificationCriterionResultSchema),
  officialSummary: Type.Object({
    municipality: Type.String(),
    address: Type.String(),
    surfaceAreaM2: Type.Number(),
    constructionYear: Type.Number(),
    primaryUse: Type.String(),
    barrioScore: Type.Number({ minimum: 0, maximum: 100 }),
    trafficLight: Type.String(),
    ceeRating: Type.Union([Type.String(), Type.Null()]),
    ceeExpired: Type.Boolean(),
    iteStatus: Type.Union([Type.String(), Type.Null()]),
    isStressedMarket: Type.Boolean(),
    serpaviRangeEurM2: Type.Union([
      Type.Object({
        lower: Type.Number(),
        upper: Type.Number(),
      }),
      Type.Null(),
    ]),
    floodRisk: Type.String(),
    noiseLevelDba: Type.Union([Type.Number(), Type.Null()]),
  }),
  dossierUrl: Type.String(),
});

export type VerifiedAgencyCard = Static<typeof VerifiedAgencyCardSchema>;

export interface EvaluateAgencySealOptions {
  declaredSurfaceM2?: number;
  declaredUse?: string;
  isRental?: boolean;
  disclosedSerpaviRange?: boolean;
  baseSiteUrl?: string;
}

/**
 * Deterministically evaluates whether a property satisfies the 5 public, non-purchasable
 * objective criteria for the "Ficha Verificada OpenBarrio" seal.
 * Never alters BarrioScore or hides official risks.
 */
export function evaluateAgencyVerificationSeal(
  report: PropertyAuditReport,
  options: EvaluateAgencySealOptions = {}
): VerifiedAgencyCard {
  const refcat = report.property.cadastralReference;
  const officialSurface = report.property.unit?.builtSurfaceM2 ?? report.property.building.builtSurfaceM2;
  const officialUse = (report.property.unit?.use ?? report.property.building.primaryUse ?? 'UNKNOWN').trim();
  let baseUrl = options.baseSiteUrl ?? 'https://openbarrio.org';
  while (baseUrl.endsWith('/')) {
    baseUrl = baseUrl.slice(0, -1);
  }
  const dossierUrl = `${baseUrl}/informe/${encodeURIComponent(refcat)}`;

  const criteria: VerificationCriterionResult[] = [];
  let hasDiscrepancy = false;
  let hasIncomplete = false;

  // 1. Cadastral surface match (<= 15% discrepancy when declared surface is provided)
  if (officialSurface <= 0) {
    hasIncomplete = true;
    criteria.push({
      id: 'cadastral_surface_match',
      passed: false,
      status: 'fail',
      officialValue: `${officialSurface} m²`,
      declaredValue: options.declaredSurfaceM2 !== undefined ? `${options.declaredSurfaceM2} m²` : undefined,
      legalReference: 'Texto Refundido Ley del Catastro Inmobiliario (RD Legislativo 1/2004)',
      reason: 'Official cadastral built surface is unavailable or zero.',
    });
  } else if (options.declaredSurfaceM2 !== undefined && options.declaredSurfaceM2 > 0) {
    const diffPct = Math.abs((options.declaredSurfaceM2 - officialSurface) / officialSurface) * 100;
    const roundedDiff = Math.round(diffPct * 10) / 10;
    const passed = diffPct <= 15;
    if (!passed) hasDiscrepancy = true;
    criteria.push({
      id: 'cadastral_surface_match',
      passed,
      status: passed ? 'pass' : 'fail',
      officialValue: `${officialSurface} m²`,
      declaredValue: `${options.declaredSurfaceM2} m²`,
      legalReference: 'Jurisprudencia TS (>15% exceso/defecto de cabida) & RD Leg. 1/2004',
      reason: passed
        ? `Declared surface matches Catastro OVC within tolerance (${roundedDiff}% deviation <= 15%).`
        : `Declared surface diverges by ${roundedDiff}% from official Catastro OVC (>15% legal alert threshold).`,
    });
  } else {
    criteria.push({
      id: 'cadastral_surface_match',
      passed: true,
      status: 'pass',
      officialValue: `${officialSurface} m²`,
      legalReference: 'RD Legislativo 1/2004 (Catastro OVC)',
      reason: 'Official cadastral surface verified directly from Sede del Catastro.',
    });
  }

  // 2. Residential use integrity (no HIGH substandard housing risk & no incompatible declared use)
  const substandardHigh = report.substandardHousing?.severity === 'HIGH';
  const declaredNonRes = options.declaredUse ? isNonResidentialCadastralUse(options.declaredUse) : false;
  const officialNonRes = isNonResidentialCadastralUse(officialUse);
  const useMismatch = Boolean(
    options.declaredUse &&
      !declaredNonRes &&
      officialNonRes
  );
  const usePassed = !substandardHigh && !useMismatch;
  if (!usePassed) hasDiscrepancy = true;

  criteria.push({
    id: 'residential_use_integrity',
    passed: usePassed,
    status: usePassed ? 'pass' : 'fail',
    officialValue: officialUse,
    declaredValue: options.declaredUse,
    legalReference: 'Ley de Ordenación de la Edificación & Cédula de Habitabilidad autonómica',
    reason: usePassed
      ? 'Official cadastral use is compatible with residential occupation without substandard housing alerts.'
      : 'High risk of commercial-to-residential mismatch or substandard housing detected in official Catastro.',
  });

  // 3. Valid non-expired official CEE (RD 390/2021)
  const cee = report.energy;
  const hasOfficialCee = Boolean(cee && !cee.isEstimated);
  const ceeValid = Boolean(hasOfficialCee && !cee?.isExpired);
  if (!hasOfficialCee) {
    hasIncomplete = true;
  } else if (cee?.isExpired) {
    hasDiscrepancy = true;
  }
  criteria.push({
    id: 'valid_energy_certificate',
    passed: ceeValid,
    status: ceeValid ? 'pass' : 'fail',
    officialValue: cee
      ? `${cee.ratingEmissions}/${cee.ratingConsumption}${cee.isEstimated ? ' (estimated)' : ''}${cee.isExpired ? ' (expired)' : ''}`
      : 'Unavailable',
    legalReference: 'Real Decreto 390/2021 (Certificado de Eficiencia Energética)',
    reason: ceeValid
      ? 'Official non-expired Energy Performance Certificate verified in regional register.'
      : !cee
        ? 'No Energy Performance Certificate found in official regional registry.'
        : cee.isEstimated
          ? 'Only an estimated CEE is available; an official registered certificate is required under RD 390/2021.'
          : 'Official Energy Performance Certificate is expired and requires renewal under RD 390/2021.',
  });

  // 4. Stressed zone & SERPAVI disclosure (Ley 12/2023)
  const isStressed = Boolean(report.rentalBenchmark?.isStressedHousingZone || report.urbanPlanning?.isStressedHousingZone);
  const isRental = Boolean(options.isRental);
  if (isRental && isStressed) {
    const disclosed = options.disclosedSerpaviRange === true;
    if (!disclosed) hasDiscrepancy = true;
    criteria.push({
      id: 'stressed_zone_rent_disclosure',
      passed: disclosed,
      status: disclosed ? 'pass' : 'fail',
      officialValue: report.rentalBenchmark
        ? `Zona Tensionada (${report.rentalBenchmark.officialRangeLowerEurM2}-${report.rentalBenchmark.officialRangeUpperEurM2} EUR/m²)`
        : 'Zona Tensionada',
      declaredValue: disclosed ? 'SERPAVI range disclosed' : 'Missing SERPAVI disclosure',
      legalReference: 'Ley 12/2023 por el Derecho a la Vivienda (art. 18 & 31)',
      reason: disclosed
        ? 'Mandatory SERPAVI rental index and Stressed Housing Zone notice disclosed.'
        : 'Property lies in a declared Zona Tensionada; rental listings must disclose the official SERPAVI index.',
    });
  } else {
    criteria.push({
      id: 'stressed_zone_rent_disclosure',
      passed: true,
      status: 'not_applicable',
      officialValue: isStressed ? 'Zona Tensionada' : 'Outside Zona Tensionada',
      legalReference: 'Ley 12/2023 por el Derecho a la Vivienda',
      reason: isRental
        ? 'Property is outside declared Stressed Housing Zones.'
        : 'Stressed-zone rental cap disclosure applies only to rental listings.',
    });
  }

  // 5. Immutable direct link to complete OpenBarrio dossier
  criteria.push({
    id: 'immutable_dossier_link',
    passed: true,
    status: 'pass',
    officialValue: dossierUrl,
    legalReference: 'Ley 19/2013 de Transparencia & Directiva INSPIRE 2007/2/CE',
    reason: 'Direct immutable link to the complete unfiltered OpenBarrio audit dossier is active.',
  });

  const sealEarned = criteria.every((c) => c.passed);
  const sealStatus: VerifiedCardSealStatus = sealEarned
    ? 'VERIFIED'
    : hasDiscrepancy
      ? 'DISCREPANCY'
      : hasIncomplete
        ? 'INCOMPLETE'
        : 'DISCREPANCY';

  const addr = report.property.address;
  const formattedAddress = `${addr.street}${addr.number ? ` ${addr.number}` : ''}, ${addr.postalCode} ${addr.municipality}`.trim();

  return {
    refcat,
    generatedAt: new Date().toISOString(),
    criteriaVersion: AGENCY_VERIFICATION_CRITERIA_VERSION,
    sealStatus,
    sealEarned,
    nonPurchasableNotice: true,
    criteria,
    officialSummary: {
      municipality: addr.municipality,
      address: formattedAddress,
      surfaceAreaM2: officialSurface,
      constructionYear: report.property.building.constructionYear,
      primaryUse: officialUse,
      barrioScore: report.score.overallScore,
      trafficLight: report.score.trafficLight ?? 'UNCERTAIN',
      ceeRating: cee ? cee.ratingEmissions : null,
      ceeExpired: Boolean(cee?.isExpired),
      iteStatus: report.buildingInspection?.status ?? null,
      isStressedMarket: isStressed,
      serpaviRangeEurM2: report.rentalBenchmark
        ? {
            lower: report.rentalBenchmark.officialRangeLowerEurM2,
            upper: report.rentalBenchmark.officialRangeUpperEurM2,
          }
        : null,
      floodRisk: report.environment.floodRisk?.level ?? 'UNKNOWN',
      noiseLevelDba: report.environment.noise?.dayEveningNightDecibels ?? null,
    },
    dossierUrl,
  };
}
