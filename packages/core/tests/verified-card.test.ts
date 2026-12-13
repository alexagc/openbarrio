import { describe, it, expect } from 'vitest';
import { Value } from '@sinclair/typebox/value';
import {
  VerifiedAgencyCardSchema,
  evaluateAgencyVerificationSeal,
  type PropertyAuditReport,
} from '../src/index.js';

function createBaseReport(): PropertyAuditReport {
  return {
    id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    generatedAt: '2026-12-13T10:00:00.000Z',
    property: {
      cadastralReference: '9872023VH5797S0001WX',
      address: {
        street: 'Calle Mayor',
        number: '12',
        postalCode: '28013',
        municipality: 'Madrid',
        province: 'Madrid',
      },
      coordinates: { latitude: 40.4168, longitude: -3.7038, srs: 'EPSG:4326' },
      building: {
        constructionYear: 2008,
        builtSurfaceM2: 100,
        primaryUse: 'Residencial',
        unitsCount: 12,
        hasCommercialGroundFloor: false,
      },
      typology: 'RESIDENTIAL',
    },
    environment: {
      noise: { dayEveningNightDecibels: 54, category: 'QUIET', predominantSource: 'ROAD_TRAFFIC' },
      floodRisk: { level: 'NONE', returnPeriodYears: null, isInPreferentialFlowZone: false },
    },
    energy: {
      ratingEmissions: 'C',
      ratingConsumption: 'C',
      scope: 'unit',
      isEstimated: false,
      isExpired: false,
      validUntil: '2030-01-01',
    },
    rentalBenchmark: {
      officialRangeLowerEurM2: 14.5,
      officialRangeUpperEurM2: 19.2,
      estimatedMonthlyRentLowerEur: 1450,
      estimatedMonthlyRentUpperEur: 1920,
      isStressedHousingZone: true,
    },
    score: {
      overallScore: 86,
      subscores: {
        building: 90,
        connectivity: 88,
        environmental: 85,
        socioeconomic: 82,
        urbanPlanning: 85,
      },
      keyHighlights: [],
      keyRisks: [],
      trafficLight: 'GREEN',
    },
  };
}

describe('Verified Agency Card & 5-Criterion Seal Evaluator', () => {
  it('awards VERIFIED seal when all 5 objective criteria pass', () => {
    const report = createBaseReport();
    const card = evaluateAgencyVerificationSeal(report, {
      declaredSurfaceM2: 105,
      declaredUse: 'Residencial',
      isRental: true,
      disclosedSerpaviRange: true,
    });

    expect(Value.Check(VerifiedAgencyCardSchema, card)).toBe(true);
    expect(card.sealEarned).toBe(true);
    expect(card.sealStatus).toBe('VERIFIED');
    expect(card.nonPurchasableNotice).toBe(true);
    expect(card.criteria).toHaveLength(5);
    expect(card.criteria.every((c) => c.passed)).toBe(true);
  });

  it('flags DISCREPANCY when declared surface exceeds 15% tolerance', () => {
    const report = createBaseReport();
    const card = evaluateAgencyVerificationSeal(report, {
      declaredSurfaceM2: 130,
    });

    expect(card.sealEarned).toBe(false);
    expect(card.sealStatus).toBe('DISCREPANCY');
    const surfaceCrit = card.criteria.find((c) => c.id === 'cadastral_surface_match');
    expect(surfaceCrit?.passed).toBe(false);
    expect(surfaceCrit?.reason).toContain('30%');
  });

  it('flags DISCREPANCY when CEE is expired or rental omits SERPAVI in Zona Tensionada', () => {
    const report = createBaseReport();
    report.energy = {
      ...report.energy!,
      isExpired: true,
    };

    const card = evaluateAgencyVerificationSeal(report, {
      isRental: true,
      disclosedSerpaviRange: false,
    });

    expect(card.sealEarned).toBe(false);
    expect(card.sealStatus).toBe('DISCREPANCY');
    expect(card.criteria.find((c) => c.id === 'valid_energy_certificate')?.passed).toBe(false);
    expect(card.criteria.find((c) => c.id === 'stressed_zone_rent_disclosure')?.passed).toBe(false);
  });

  it('flags INCOMPLETE when official CEE is missing or estimated', () => {
    const report = createBaseReport();
    report.energy = undefined;

    const card = evaluateAgencyVerificationSeal(report);
    expect(card.sealEarned).toBe(false);
    expect(card.sealStatus).toBe('INCOMPLETE');
    expect(card.criteria.find((c) => c.id === 'valid_energy_certificate')?.passed).toBe(false);
  });

  it('fails residential_use_integrity when substandard housing alert is HIGH', () => {
    const report = createBaseReport();
    report.substandardHousing = {
      severity: 'HIGH',
      isAlert: true,
      detectedUse: 'Comercial',
      floor: 'PB',
      warningMessage: 'Substandard commercial-to-residential alert',
      legalRisks: [],
      isGroundFloorOrBasement: true,
      lacksResidentialSubdivision: true,
      penaltyApplied: 25,
    };

    const card = evaluateAgencyVerificationSeal(report);
    expect(card.sealEarned).toBe(false);
    expect(card.sealStatus).toBe('DISCREPANCY');
    expect(card.criteria.find((c) => c.id === 'residential_use_integrity')?.passed).toBe(false);
  });
});
