import { Type, Static } from '@sinclair/typebox';

export const OBSERVATORY_K_ANONYMITY_THRESHOLD = 5;

export const ObservatoryMetricStatusSchema = Type.Union([
  Type.Literal('ok'),
  Type.Literal('partial'),
  Type.Literal('out_of_coverage'),
  Type.Literal('suppressed_for_privacy'),
]);

export type ObservatoryMetricStatus = Static<typeof ObservatoryMetricStatusSchema>;

export const ObservatoryExportFormatSchema = Type.Union([
  Type.Literal('csv'),
  Type.Literal('json'),
  Type.Literal('geojson'),
]);

export type ObservatoryExportFormat = Static<typeof ObservatoryExportFormatSchema>;

export const MunicipalObservatoryMetricSchema = Type.Object({
  status: ObservatoryMetricStatusSchema,
  value: Type.Union([Type.Number(), Type.Null()]),
  sampleCount: Type.Union([Type.Integer({ minimum: 0 }), Type.Null()]),
  coveragePct: Type.Number({ minimum: 0, maximum: 100 }),
  sourceName: Type.String(),
  sourceDate: Type.String(),
});

export type MunicipalObservatoryMetric = Static<typeof MunicipalObservatoryMetricSchema>;

export const MunicipalObservatoryRecordSchema = Type.Object({
  municipalityCode: Type.String({ pattern: '^[0-9]{5}$' }),
  municipalityName: Type.String({ minLength: 1 }),
  provinceCode: Type.String({ pattern: '^[0-9]{2}$' }),
  provinceName: Type.String({ minLength: 1 }),
  autonomousCommunity: Type.String({ minLength: 1 }),
  iteOverdueOrUnfavorable: MunicipalObservatoryMetricSchema,
  itePreventiveAgeAlert: MunicipalObservatoryMetricSchema,
  substandardHousingSignals: MunicipalObservatoryMetricSchema,
  isStressedMarket: Type.Boolean(),
  serpaviMedianEurM2: Type.Union([Type.Number(), Type.Null()]),
  serpaviSourceDate: Type.String(),
  stressedZoneCoveragePct: Type.Number({ minimum: 0, maximum: 100 }),
  coordinates: Type.Optional(
    Type.Object({
      lat: Type.Number({ minimum: -90, maximum: 90 }),
      lon: Type.Number({ minimum: -180, maximum: 180 }),
    })
  ),
  updatedAt: Type.String(),
});

export type MunicipalObservatoryRecord = Static<typeof MunicipalObservatoryRecordSchema>;

export const ObservatoryQuerySchema = Type.Object({
  q: Type.Optional(Type.String({ maxLength: 100 })),
  province: Type.Optional(Type.String({ maxLength: 50 })),
  stressedOnly: Type.Optional(Type.Boolean()),
  page: Type.Optional(Type.Integer({ minimum: 1, default: 1 })),
  limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 100, default: 20 })),
});

export type ObservatoryQuery = Static<typeof ObservatoryQuerySchema>;

export const MunicipalObservatoryListResponseSchema = Type.Object({
  items: Type.Array(MunicipalObservatoryRecordSchema),
  total: Type.Integer({ minimum: 0 }),
  page: Type.Integer({ minimum: 1 }),
  limit: Type.Integer({ minimum: 1 }),
  kAnonymityThreshold: Type.Integer({ minimum: 1 }),
  aggregateOnlyNotice: Type.Literal(true),
  generatedAt: Type.String(),
});

export type MunicipalObservatoryListResponse = Static<typeof MunicipalObservatoryListResponseSchema>;

export interface KAnonymityResult {
  status: ObservatoryMetricStatus;
  value: number | null;
  sampleCount: number | null;
}

/**
 * Applies k-anonymity cell suppression to municipal aggregate counts so small sample sizes
 * cannot re-identify individual buildings or owners.
 */
export function applyObservatoryKAnonymity(
  affectedCount: number,
  totalSampleCount: number,
  threshold: number = OBSERVATORY_K_ANONYMITY_THRESHOLD
): KAnonymityResult {
  if (totalSampleCount <= 0) {
    return { status: 'out_of_coverage', value: null, sampleCount: null };
  }
  if (totalSampleCount < threshold || (affectedCount > 0 && affectedCount < threshold)) {
    return { status: 'suppressed_for_privacy', value: null, sampleCount: null };
  }
  const pct = Math.round((affectedCount / totalSampleCount) * 1000) / 10;
  return {
    status: 'ok',
    value: pct,
    sampleCount: totalSampleCount,
  };
}

/**
 * Escapes CSV fields safely against spreadsheet formula injection (=, +, -, @, tab, CR).
 */
function escapeCsvCell(raw: string | number | boolean | null | undefined): string {
  if (raw === null || raw === undefined) return '';
  let str = String(raw);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function serializeObservatoryCsv(records: MunicipalObservatoryRecord[]): string {
  const headers = [
    'municipality_code',
    'municipality_name',
    'province_code',
    'province_name',
    'autonomous_community',
    'ite_overdue_or_unfavorable_status',
    'ite_overdue_or_unfavorable_pct',
    'ite_sample_count',
    'ite_coverage_pct',
    'ite_source_name',
    'ite_source_date',
    'ite_preventive_alert_status',
    'ite_preventive_alert_pct',
    'substandard_signals_status',
    'substandard_signals_pct',
    'substandard_coverage_pct',
    'substandard_source_date',
    'is_stressed_market_ley_12_2023',
    'serpavi_median_eur_m2',
    'serpavi_source_date',
    'stressed_zone_coverage_pct',
    'updated_at',
  ];

  const rows = records.map((r) =>
    [
      r.municipalityCode,
      r.municipalityName,
      r.provinceCode,
      r.provinceName,
      r.autonomousCommunity,
      r.iteOverdueOrUnfavorable.status,
      r.iteOverdueOrUnfavorable.value,
      r.iteOverdueOrUnfavorable.sampleCount,
      r.iteOverdueOrUnfavorable.coveragePct,
      r.iteOverdueOrUnfavorable.sourceName,
      r.iteOverdueOrUnfavorable.sourceDate,
      r.itePreventiveAgeAlert.status,
      r.itePreventiveAgeAlert.value,
      r.substandardHousingSignals.status,
      r.substandardHousingSignals.value,
      r.substandardHousingSignals.coveragePct,
      r.substandardHousingSignals.sourceDate,
      r.isStressedMarket,
      r.serpaviMedianEurM2,
      r.serpaviSourceDate,
      r.stressedZoneCoveragePct,
      r.updatedAt,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}

export function serializeObservatoryJson(records: MunicipalObservatoryRecord[]): string {
  return JSON.stringify(
    {
      schema: 'openbarrio.observatory.v2',
      kAnonymityThreshold: OBSERVATORY_K_ANONYMITY_THRESHOLD,
      aggregateOnly: true,
      license: 'Open Data Spain (Ley 37/2007) & CC BY 4.0',
      totalRecords: records.length,
      items: records,
    },
    null,
    2
  );
}

export function serializeObservatoryGeoJson(records: MunicipalObservatoryRecord[]): string {
  const features = records
    .filter((r) => r.coordinates && Number.isFinite(r.coordinates.lat) && Number.isFinite(r.coordinates.lon))
    .map((r) => ({
      type: 'Feature',
      id: r.municipalityCode,
      geometry: {
        type: 'Point',
        coordinates: [r.coordinates!.lon, r.coordinates!.lat],
      },
      properties: {
        municipalityCode: r.municipalityCode,
        municipalityName: r.municipalityName,
        provinceCode: r.provinceCode,
        provinceName: r.provinceName,
        autonomousCommunity: r.autonomousCommunity,
        iteOverdueOrUnfavorable: r.iteOverdueOrUnfavorable,
        itePreventiveAgeAlert: r.itePreventiveAgeAlert,
        substandardHousingSignals: r.substandardHousingSignals,
        isStressedMarket: r.isStressedMarket,
        serpaviMedianEurM2: r.serpaviMedianEurM2,
        serpaviSourceDate: r.serpaviSourceDate,
        stressedZoneCoveragePct: r.stressedZoneCoveragePct,
        updatedAt: r.updatedAt,
      },
    }));

  return JSON.stringify(
    {
      type: 'FeatureCollection',
      name: 'openbarrio_municipal_observatory',
      kAnonymityThreshold: OBSERVATORY_K_ANONYMITY_THRESHOLD,
      features,
    },
    null,
    2
  );
}
