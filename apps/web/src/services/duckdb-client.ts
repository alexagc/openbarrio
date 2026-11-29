import {
  parseParquetManifest,
  type OpenDataColumnAttribution,
  type ParquetManifest,
} from '@openbarrio/core';

export interface DuckDbEnvConfig {
  VITE_DATA_URL?: string;
  VITE_TILES_URL?: string;
  VITE_API_URL?: string;
  VITE_DUCKDB_BASE_URL?: string;
}

export interface OpenDataRow {
  municipality_code: string;
  municipality_name: string;
  province_code: string;
  avg_net_income_eur: number | null;
  vut_pct: number | null;
  radon_zone: string | null;
  seismic_ab: number | null;
  serpavi_stressed: boolean | null;
  ftth_pct: number | null;
}

export type OpenDataSortField =
  | 'municipality_name'
  | 'avg_net_income_eur'
  | 'vut_pct'
  | 'seismic_ab'
  | 'ftth_pct';

export interface OpenDataQueryOptions {
  provinceCode?: string;
  search?: string;
  sortBy?: OpenDataSortField;
  sortDir?: 'ASC' | 'DESC';
  limit?: number;
}

const ALLOWED_SORT_FIELDS = new Set<OpenDataSortField>([
  'municipality_name',
  'avg_net_income_eur',
  'vut_pct',
  'seismic_ab',
  'ftth_pct',
]);

/**
 * Resolves the base URL for Parquet open datasets.
 * Prefers direct browser-to-R2 URLs (VITE_DATA_URL or VITE_TILES_URL/parquet) so production
 * HTTP Range queries never consume Cloudflare Worker requests. Falls back to local API dev proxy only
 * when R2 public URLs are not configured.
 */
export function resolveParquetBaseUrl(env?: DuckDbEnvConfig): string {
  const sourceEnv = env ?? (import.meta.env as unknown as DuckDbEnvConfig);
  const dataUrl = sourceEnv.VITE_DATA_URL?.trim();
  if (dataUrl) {
    return dataUrl.replace(/\/$/, '');
  }

  const tilesUrl = sourceEnv.VITE_TILES_URL?.trim();
  if (tilesUrl) {
    return `${tilesUrl.replace(/\/$/, '')}/parquet`;
  }

  const apiUrl = sourceEnv.VITE_API_URL?.trim() || '';
  return `${apiUrl.replace(/\/$/, '')}/api/v1/tiles`;
}

export async function fetchParquetManifest(baseUrl: string): Promise<ParquetManifest> {
  const res = await fetch(`${baseUrl.replace(/\/$/, '')}/parquet_manifest.json`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`MANIFEST_HTTP_${res.status}`);
  }
  const payload: unknown = await res.json();
  const manifest = parseParquetManifest(payload);
  if (!manifest) {
    throw new Error('MANIFEST_SCHEMA_INVALID');
  }
  return manifest;
}

export interface DuckDbSession {
  queryParquet: (parquetUrl: string, options: OpenDataQueryOptions) => Promise<OpenDataRow[]>;
  close: () => Promise<void>;
}

function sanitizeSqlString(value: string): string {
  return value.replace(/'/g, "''");
}

function buildSafeParquetUrl(rawUrl: string): string {
  const base = typeof window !== 'undefined' ? window.location.origin : 'https://openbarrio.org';
  const parsed = new URL(rawUrl, base);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('UNSAFE_PARQUET_PROTOCOL');
  }
  return parsed.toString();
}

export function buildOpenDataSql(parquetUrl: string, options: OpenDataQueryOptions): string {
  const safeUrl = buildSafeParquetUrl(parquetUrl);
  const whereClauses: string[] = [];

  if (options.provinceCode && /^\d{2}$/.test(options.provinceCode.trim())) {
    whereClauses.push(`province_code = '${options.provinceCode.trim()}'`);
  }

  if (options.search && options.search.trim().length > 0) {
    const safeSearch = sanitizeSqlString(options.search.trim().slice(0, 80));
    whereClauses.push(
      `(LOWER(municipality_name) LIKE LOWER('%${safeSearch}%') OR municipality_code LIKE '${safeSearch}%')`
    );
  }

  const sortBy: OpenDataSortField =
    options.sortBy && ALLOWED_SORT_FIELDS.has(options.sortBy)
      ? options.sortBy
      : 'avg_net_income_eur';
  const sortDir = options.sortDir === 'ASC' ? 'ASC' : 'DESC';
  const limit = Math.min(Math.max(Math.trunc(options.limit ?? 100), 1), 500);
  const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

  return `
    SELECT
      municipality_code,
      municipality_name,
      province_code,
      avg_net_income_eur,
      vut_pct,
      radon_zone,
      seismic_ab,
      serpavi_stressed,
      ftth_pct
    FROM read_parquet('${sanitizeSqlString(safeUrl)}')
    ${whereSql}
    ORDER BY ${sortBy} ${sortDir} NULLS LAST, municipality_code ASC
    LIMIT ${limit}
  `.trim();
}

/**
 * Lazily initializes a single-threaded DuckDB-WASM session (no COOP/COEP headers required).
 * Never imported at app startup; loaded on-demand only inside OpenDataExplorerView.
 */
export async function initDuckDbSession(env?: DuckDbEnvConfig): Promise<DuckDbSession> {
  const duckdb = await import('@duckdb/duckdb-wasm');
  const sourceEnv = env ?? (import.meta.env as unknown as DuckDbEnvConfig);
  const customBase = sourceEnv.VITE_DUCKDB_BASE_URL?.trim();

  const bundles = customBase
    ? {
        mvp: {
          mainModule: `${customBase.replace(/\/$/, '')}/duckdb-mvp.wasm`,
          mainWorker: `${customBase.replace(/\/$/, '')}/duckdb-browser-mvp.worker.js`,
        },
        eh: {
          mainModule: `${customBase.replace(/\/$/, '')}/duckdb-eh.wasm`,
          mainWorker: `${customBase.replace(/\/$/, '')}/duckdb-browser-eh.worker.js`,
        },
      }
    : duckdb.getJsDelivrBundles();

  // Select single-threaded eh/mvp bundle (omits coi so SharedArrayBuffer / COOP-COEP is not required)
  const bundle = await duckdb.selectBundle({
    mvp: bundles.mvp,
    eh: bundles.eh,
  });

  if (!bundle.mainWorker || !bundle.mainModule) {
    throw new Error('DUCKDB_BUNDLE_UNAVAILABLE');
  }

  const workerUrl = URL.createObjectURL(
    new Blob([`importScripts("${bundle.mainWorker}");`], { type: 'text/javascript' })
  );
  const worker = new Worker(workerUrl);
  const logger = new duckdb.VoidLogger();
  const db = new duckdb.AsyncDuckDB(logger, worker);

  await db.instantiate(bundle.mainModule, bundle.pthreadWorker);
  URL.revokeObjectURL(workerUrl);

  const conn = await db.connect();

  return {
    queryParquet: async (parquetUrl: string, options: OpenDataQueryOptions): Promise<OpenDataRow[]> => {
      const sql = buildOpenDataSql(parquetUrl, options);
      const table = await conn.query(sql);
      const rows = table.toArray().map((row: Record<string, unknown>) => ({
        municipality_code: String(row.municipality_code ?? ''),
        municipality_name: String(row.municipality_name ?? ''),
        province_code: String(row.province_code ?? ''),
        avg_net_income_eur:
          row.avg_net_income_eur !== null && row.avg_net_income_eur !== undefined
            ? Number(row.avg_net_income_eur)
            : null,
        vut_pct: row.vut_pct !== null && row.vut_pct !== undefined ? Number(row.vut_pct) : null,
        radon_zone: row.radon_zone ? String(row.radon_zone) : null,
        seismic_ab:
          row.seismic_ab !== null && row.seismic_ab !== undefined ? Number(row.seismic_ab) : null,
        serpavi_stressed:
          row.serpavi_stressed !== null && row.serpavi_stressed !== undefined
            ? Boolean(row.serpavi_stressed)
            : null,
        ftth_pct: row.ftth_pct !== null && row.ftth_pct !== undefined ? Number(row.ftth_pct) : null,
      }));
      return rows;
    },
    close: async () => {
      await conn.close();
      await db.terminate();
      worker.terminate();
    },
  };
}

export function extractColumnAttributionMap(
  columns: OpenDataColumnAttribution[]
): Record<string, OpenDataColumnAttribution> {
  const map: Record<string, OpenDataColumnAttribution> = {};
  for (const col of columns) {
    map[col.column] = col;
  }
  return map;
}
