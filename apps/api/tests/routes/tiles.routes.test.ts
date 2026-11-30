import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Hono } from 'hono';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createTilesRoutes } from '../../src/routes/tiles.routes.js';

describe('Tiles & Open Data Range Routes (/api/v1/tiles)', () => {
  let tempDir: string;
  let app: Hono;
  const originalTilesDir = process.env.TILES_DIR;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ob-parquet-test-'));
    process.env.TILES_DIR = tempDir;
    fs.writeFileSync(
      path.join(tempDir, 'sample.parquet'),
      Buffer.from('PAR1-SYNTHETIC-PARQUET-DATA-PAR1')
    );
    fs.writeFileSync(
      path.join(tempDir, 'parquet_manifest.json'),
      JSON.stringify({ schemaVersion: '1.0.0', compression: 'ZSTD', datasets: [] })
    );
    app = new Hono();
    app.route('/api/v1/tiles', createTilesRoutes() as unknown as Hono);
  });

  afterEach(() => {
    if (originalTilesDir === undefined) {
      delete process.env.TILES_DIR;
    } else {
      process.env.TILES_DIR = originalTilesDir;
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('serves local .parquet files with RFC 7233 HTTP Range 206 Partial Content', async () => {
    const res = await app.request('/api/v1/tiles/sample.parquet', {
      headers: { Range: 'bytes=0-3' },
    });

    expect(res.status).toBe(206);
    expect(res.headers.get('content-type')).toBe('application/vnd.apache.parquet');
    expect(res.headers.get('accept-ranges')).toBe('bytes');
    expect(res.headers.get('content-range')).toBe('bytes 0-3/32');
    const body = await res.text();
    expect(body).toBe('PAR1');
  });

  it('serves parquet_manifest.json with application/json', async () => {
    const res = await app.request('/api/v1/tiles/parquet_manifest.json');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/json');
  });

  it('rejects path traversal and disallowed extensions with RFC 7807 problem+json', async () => {
    const traversal = await app.request('/api/v1/tiles/..%2Fsecret.parquet');
    expect(traversal.status).toBe(400);
    expect(traversal.headers.get('content-type')).toContain('application/problem+json');

    const disallowed = await app.request('/api/v1/tiles/openbarrio.sqlite');
    expect(disallowed.status).toBe(400);
    expect(disallowed.headers.get('content-type')).toContain('application/problem+json');
  });

  it('proxies R2 parquet/* keys and exposes Range headers without custom R2 domain', async () => {
    const requestedKeys: string[] = [];
    const mockBucket = {
      async get(key: string, options?: { range?: { offset?: number; length?: number } }) {
        requestedKeys.push(key);
        if (key === 'parquet/parquet_manifest.json') {
          return {
            body: JSON.stringify({ schemaVersion: '1.0.0', compression: 'ZSTD', datasets: [] }),
            size: 62,
            httpEtag: '"manifest-etag"',
          };
        }
        if (key === 'parquet/sample.parquet') {
          return {
            body: 'PAR1',
            size: 32,
            range: options?.range ?? { offset: 0, length: 4 },
            httpEtag: '"parquet-etag"',
          };
        }
        return null;
      },
    };

    const r2App = new Hono<{ Bindings: { TILES_BUCKET: typeof mockBucket } }>();
    r2App.route('/api/v1/tiles', createTilesRoutes() as unknown as Hono);

    const manifestRes = await r2App.request(
      '/api/v1/tiles/parquet_manifest.json',
      {},
      { TILES_BUCKET: mockBucket }
    );
    expect(manifestRes.status).toBe(200);
    expect(manifestRes.headers.get('cache-control')).toBe('public, max-age=3600');
    expect(manifestRes.headers.get('access-control-expose-headers')).toContain('Content-Range');

    const rangeRes = await r2App.request(
      '/api/v1/tiles/sample.parquet',
      { headers: { Range: 'bytes=0-3' } },
      { TILES_BUCKET: mockBucket }
    );
    expect(rangeRes.status).toBe(206);
    expect(rangeRes.headers.get('content-range')).toBe('bytes 0-3/32');
    expect(await rangeRes.text()).toBe('PAR1');
    expect(requestedKeys).toEqual(['parquet/parquet_manifest.json', 'parquet/sample.parquet']);
  });
});
