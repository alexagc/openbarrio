import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { OPEN_DATA_DEFAULT_COLUMNS } from '@openbarrio/core';
import { LanguageProvider } from '../src/i18n';
import * as duckdbClient from '../src/services/duckdb-client';
import { OpenDataExplorerView } from '../src/views/OpenDataExplorerView';

describe('Lazy DuckDB-WASM & Open Data Explorer (CWV + Browser-to-R2)', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('never statically imports @duckdb/duckdb-wasm or pdfjs-dist in entry or core views (0 KB CWV impact)', () => {
    const srcRoot = path.resolve(process.cwd(), 'src');
    const guardedFiles = [
      'App.tsx',
      'views/LandingView.tsx',
      'views/GisWorkspaceView.tsx',
      'components/AuditDossier.tsx',
    ];

    for (const relPath of guardedFiles) {
      const content = fs.readFileSync(path.join(srcRoot, relPath), 'utf8');
      expect(content).not.toContain('@duckdb/duckdb-wasm');
      expect(content).not.toContain('pdfjs-dist');
    }

    const duckdbService = fs.readFileSync(path.join(srcRoot, 'services/duckdb-client.ts'), 'utf8');
    expect(duckdbService).toContain("await import('@duckdb/duckdb-wasm')");
    expect(duckdbService).not.toMatch(/^import\s+.*@duckdb\/duckdb-wasm/m);

    const pdfService = fs.readFileSync(path.join(srcRoot, 'services/nota-simple-pdf.ts'), 'utf8');
    expect(pdfService).toContain("await import('pdfjs-dist");
    expect(pdfService).not.toMatch(/^import\s+.*pdfjs-dist/m);
  });

  it('resolves browser-to-R2 Parquet URLs directly without proxying through Cloudflare Workers', () => {
    expect(
      duckdbClient.resolveParquetBaseUrl({
        VITE_DATA_URL: 'https://data.openbarrio.org/parquet/',
        VITE_TILES_URL: 'https://tiles.openbarrio.org',
        VITE_API_URL: 'https://api.openbarrio.org',
      })
    ).toBe('https://data.openbarrio.org/parquet');

    expect(
      duckdbClient.resolveParquetBaseUrl({
        VITE_TILES_URL: 'https://tiles.openbarrio.org/',
        VITE_API_URL: 'https://api.openbarrio.org',
      })
    ).toBe('https://tiles.openbarrio.org/parquet');

    expect(
      duckdbClient.resolveParquetBaseUrl({
        VITE_API_URL: 'http://localhost:3001',
      })
    ).toBe('http://localhost:3001/api/v1/tiles');

    const sql = duckdbClient.buildOpenDataSql(
      'https://tiles.openbarrio.org/parquet/municipalities_summary.parquet',
      { provinceCode: '28', search: "Mad'rid", sortBy: 'avg_net_income_eur', sortDir: 'DESC', limit: 50 }
    );
    expect(sql).toContain("read_parquet('https://tiles.openbarrio.org/parquet/municipalities_summary.parquet')");
    expect(sql).toContain("province_code = '28'");
    expect(sql).toContain("Mad''rid");
    expect(() => duckdbClient.buildOpenDataSql('javascript:alert(1)', {})).toThrow(
      'UNSAFE_PARQUET_PROTOCOL'
    );
  });

  it('renders open-data-unavailable cleanly when R2 Parquet manifest is missing', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response(null, { status: 404 }));

    render(
      <LanguageProvider>
        <OpenDataExplorerView />
      </LanguageProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('open-data-unavailable')).toBeTruthy();
    });
    expect(screen.getByTestId('open-data-attribution-table')).toBeTruthy();
  });

  it('loads manifest, queries via lazy DuckDB session, shows source/date attribution, and enables open exports', async () => {
    const manifestPayload = {
      schemaVersion: '1.0.0',
      generatedAt: '2026-11-29T12:00:00Z',
      compression: 'ZSTD' as const,
      datasets: [
        {
          id: 'municipalities-summary',
          scope: 'national' as const,
          path: 'municipalities_summary.parquet',
          sizeBytes: 4096,
          rowCount: 1,
          sha256: 'deadbeef',
          source: 'INE, IGN & SETELECO',
          sourceDate: '2026-11-15',
          license: 'Ley 37/2007 & CC BY 4.0',
          columns: OPEN_DATA_DEFAULT_COLUMNS.map((c) => ({ ...c, sourceDate: '2026-11-15' })),
        },
      ],
    };

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(manifestPayload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const mockQuery = vi.fn().mockResolvedValue([
      {
        municipality_code: '28079',
        municipality_name: 'Madrid',
        province_code: '28',
        avg_net_income_eur: 41250,
        vut_pct: 2.45,
        radon_zone: 'ZONE_I',
        seismic_ab: 0.04,
        serpavi_stressed: false,
        ftth_pct: 98.7,
      },
    ]);
    const mockClose = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(duckdbClient, 'initDuckDbSession').mockResolvedValue({
      queryParquet: mockQuery,
      close: mockClose,
    });

    render(
      <LanguageProvider>
        <OpenDataExplorerView />
      </LanguageProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('open-data-run-btn')).toBeTruthy();
    });

    fireEvent.click(screen.getByTestId('open-data-run-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('open-data-results-table')).toBeTruthy();
    });

    expect(mockQuery).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('open-data-results-table').textContent).toContain('Madrid');
    expect(screen.getByTestId('open-data-results-table').textContent).toContain('2026-11-15');
    expect(screen.getByTestId('open-data-export-parquet').getAttribute('href')).toContain(
      'municipalities_summary.parquet'
    );
  });
});
