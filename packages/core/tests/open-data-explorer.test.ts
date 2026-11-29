import { describe, it, expect } from 'vitest';
import { Value } from '@sinclair/typebox/value';
import {
  OPEN_DATA_DEFAULT_COLUMNS,
  ParquetManifestSchema,
  serializeOpenDataToCsv,
  serializeOpenDataToJson,
} from '../src/index.js';

describe('Open Data Explorer Contracts & Attribution (@openbarrio/core)', () => {
  it('validates ParquetManifestSchema and includes mandatory source/date/license per column', () => {
    const sampleManifest = {
      schemaVersion: '1.0.0',
      generatedAt: '2026-11-29T12:00:00Z',
      compression: 'ZSTD' as const,
      datasets: [
        {
          id: 'municipalities-summary',
          scope: 'national' as const,
          path: 'parquet/municipalities_summary.parquet',
          sizeBytes: 124500,
          rowCount: 8131,
          sha256: 'abc123def456',
          source: 'INE / IGN / MIVAU / SETELECO',
          sourceDate: '2026-11-01',
          license: 'Ley 37/2007 & CC BY 4.0',
          columns: OPEN_DATA_DEFAULT_COLUMNS,
        },
      ],
    };

    expect(Value.Check(ParquetManifestSchema, sampleManifest)).toBe(true);
    for (const col of OPEN_DATA_DEFAULT_COLUMNS) {
      expect(col.source.length).toBeGreaterThan(3);
      expect(col.license.length).toBeGreaterThan(3);
    }
  });

  it('serializes CSV and JSON with explicit source and date attribution metadata', () => {
    const rows = [
      {
        municipality_code: '28079',
        municipality_name: 'Madrid, Centro',
        province_code: '28',
        avg_net_income_eur: 41250,
      },
    ];
    const cols = OPEN_DATA_DEFAULT_COLUMNS.slice(0, 4).map((c) => ({
      ...c,
      sourceDate: '2026-10-15',
    }));

    const csv = serializeOpenDataToCsv(rows, cols);
    expect(csv).toContain('# avg_net_income_eur: source="INE Atlas de Distribución de Renta de los Hogares (ADRH)" | date="2026-10-15"');
    expect(csv).toContain('"Madrid, Centro"');

    const jsonText = serializeOpenDataToJson(rows, cols, {
      datasetId: 'municipalities-summary',
      exportedAt: '2026-11-29T12:00:00Z',
    });
    const parsed = JSON.parse(jsonText);
    expect(parsed.rowCount).toBe(1);
    expect(parsed.attribution).toHaveLength(4);
    expect(parsed.attribution[3].sourceDate).toBe('2026-10-15');
  });
});
