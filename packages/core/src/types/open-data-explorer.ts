import { Type, type Static } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';

export const OpenDataExportFormatSchema = Type.Union([
  Type.Literal('csv'),
  Type.Literal('json'),
  Type.Literal('parquet'),
]);

export type OpenDataExportFormat = Static<typeof OpenDataExportFormatSchema>;

export const OpenDataScopeSchema = Type.Union([
  Type.Literal('national'),
  Type.Literal('province'),
  Type.Literal('municipality'),
]);

export type OpenDataScope = Static<typeof OpenDataScopeSchema>;

export const OpenDataColumnAttributionSchema = Type.Object(
  {
    column: Type.String({ minLength: 1 }),
    labelKey: Type.String({ minLength: 1 }),
    source: Type.String({ minLength: 1 }),
    sourceDate: Type.String({ minLength: 1 }),
    license: Type.String({ minLength: 1 }),
    unit: Type.Optional(Type.String()),
  },
  { additionalProperties: false }
);

export type OpenDataColumnAttribution = Static<typeof OpenDataColumnAttributionSchema>;

export const ParquetManifestEntrySchema = Type.Object(
  {
    id: Type.String({ minLength: 1 }),
    scope: OpenDataScopeSchema,
    code: Type.Optional(Type.String()),
    path: Type.String({ minLength: 1 }),
    sizeBytes: Type.Number({ minimum: 0 }),
    rowCount: Type.Number({ minimum: 0 }),
    sha256: Type.String({ minLength: 1 }),
    source: Type.String({ minLength: 1 }),
    sourceDate: Type.String({ minLength: 1 }),
    license: Type.String({ minLength: 1 }),
    columns: Type.Array(OpenDataColumnAttributionSchema),
  },
  { additionalProperties: false }
);

export type ParquetManifestEntry = Static<typeof ParquetManifestEntrySchema>;

export const ParquetManifestSchema = Type.Object(
  {
    schemaVersion: Type.String(),
    generatedAt: Type.String(),
    compression: Type.Literal('ZSTD'),
    datasets: Type.Array(ParquetManifestEntrySchema),
  },
  { additionalProperties: false }
);

export type ParquetManifest = Static<typeof ParquetManifestSchema>;

export function parseParquetManifest(raw: unknown): ParquetManifest | null {
  return Value.Check(ParquetManifestSchema, raw) ? raw : null;
}

export const OPEN_DATA_DEFAULT_COLUMNS: OpenDataColumnAttribution[] = [
  {
    column: 'municipality_code',
    labelKey: 'openData.colMunicipalityCode',
    source: 'INE / IGN Nomenclátor Geográfico de Municipios',
    sourceDate: 'manifest-driven',
    license: 'CC BY 4.0 / IGN Open Data',
  },
  {
    column: 'municipality_name',
    labelKey: 'openData.colMunicipalityName',
    source: 'INE / IGN Nomenclátor Geográfico de Municipios',
    sourceDate: 'manifest-driven',
    license: 'CC BY 4.0 / IGN Open Data',
  },
  {
    column: 'province_code',
    labelKey: 'openData.colProvinceCode',
    source: 'INE Relación de Provincias',
    sourceDate: 'manifest-driven',
    license: 'INE Open Reuse (Ley 37/2007)',
  },
  {
    column: 'avg_net_income_eur',
    labelKey: 'openData.colIncome',
    source: 'INE Atlas de Distribución de Renta de los Hogares (ADRH)',
    sourceDate: 'manifest-driven',
    license: 'INE Open Reuse (Ley 37/2007)',
    unit: 'EUR/year',
  },
  {
    column: 'vut_pct',
    labelKey: 'openData.colVutPct',
    source: 'INE Estadística Experimental de Viviendas de Uso Turístico',
    sourceDate: 'manifest-driven',
    license: 'INE Open Reuse (Ley 37/2007)',
    unit: '%',
  },
  {
    column: 'radon_zone',
    labelKey: 'openData.colRadonZone',
    source: 'CTE DB-HS 6 / CSN (RD 732/2019)',
    sourceDate: 'manifest-driven',
    license: 'BOE / Public Statutory Classification',
  },
  {
    column: 'seismic_ab',
    labelKey: 'openData.colSeismicAb',
    source: 'IGN NCSE-02 (RD 997/2002)',
    sourceDate: 'manifest-driven',
    license: 'CC BY 4.0 / IGN',
    unit: 'g',
  },
  {
    column: 'serpavi_stressed',
    labelKey: 'openData.colSerpaviStressed',
    source: 'MIVAU SERPAVI / Ley 12/2023',
    sourceDate: 'manifest-driven',
    license: 'Public Open Data (MIVAU)',
  },
  {
    column: 'ftth_pct',
    labelKey: 'openData.colFtthPct',
    source: 'SETELECO / CNMC Cobertura Banda Ancha',
    sourceDate: 'manifest-driven',
    license: 'Public Open Data (SETELECO/CNMC)',
    unit: '%',
  },
  {
    column: 'air_quality_aqi',
    labelKey: 'openData.colAirQualityAqi',
    source: 'MITECO Red Oficial de Calidad del Aire (ICA)',
    sourceDate: 'manifest-driven',
    license: 'MITECO Open Data (Ley 37/2007 RISP)',
    unit: 'ICA',
  },
  {
    column: 'security_offenses_per_1000',
    labelKey: 'openData.colSecurityRate',
    source: 'Ministerio del Interior — Portal Estadístico de Criminalidad (SEC, >20k hab.)',
    sourceDate: 'manifest-driven',
    license: 'MIR Open Reuse (Ley 37/2007 / RD 1495/2011)',
    unit: 'per 1,000 hab.',
  },
];

function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

/**
 * Serializes open-data rows to RFC 4180 CSV with mandatory source and sourceDate attribution comments.
 */
export function serializeOpenDataToCsv(
  rows: Array<Record<string, unknown>>,
  columns: OpenDataColumnAttribution[]
): string {
  const attributionLines = columns.map(
    (col) => `# ${col.column}: source="${col.source}" | date="${col.sourceDate}" | license="${col.license}"`
  );
  const header = columns.map((col) => escapeCsvCell(col.column)).join(',');
  const dataLines = rows.map((row) =>
    columns.map((col) => escapeCsvCell(row[col.column])).join(',')
  );
  return [...attributionLines, header, ...dataLines].join('\n');
}

/**
 * Serializes open-data rows to structured JSON preserving per-column source and date attribution.
 */
export function serializeOpenDataToJson(
  rows: Array<Record<string, unknown>>,
  columns: OpenDataColumnAttribution[],
  meta: { datasetId: string; exportedAt: string }
): string {
  return JSON.stringify(
    {
      datasetId: meta.datasetId,
      exportedAt: meta.exportedAt,
      attribution: columns.map((col) => ({
        column: col.column,
        source: col.source,
        sourceDate: col.sourceDate,
        license: col.license,
        ...(col.unit ? { unit: col.unit } : {}),
      })),
      rowCount: rows.length,
      rows,
    },
    null,
    2
  );
}
