import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { Hono } from 'hono';
import { buildApp } from '../../src/app.js';
import { createProviders } from '../../src/providers/index.js';
import { resetRateLimiter } from '../../src/middleware/rate-limit.middleware.js';
import { clearEdgeMemoryCache } from '../../src/middleware/cache.middleware.js';

describe('Municipal Observatory Routes Integration', () => {
  let app: Hono;

  beforeAll(() => {
    const providers = createProviders({ useMocks: true });
    app = buildApp({ providers }) as any;
  });

  beforeEach(() => {
    resetRateLimiter();
    clearEdgeMemoryCache();
  });

  it('returns k-anonymized municipal aggregates with coverage and source dates and zero individual refcats', async () => {
    const res = await app.request('/api/v1/observatory/municipalities');
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.aggregateOnlyNotice).toBe(true);
    expect(body.kAnonymityThreshold).toBe(5);
    expect(body.items.length).toBeGreaterThanOrEqual(5);

    // Check k-anonymity suppression on Abrera (08001, sample=3 < 5)
    const abrera = body.items.find((i: any) => i.municipalityCode === '08001');
    expect(abrera).toBeDefined();
    expect(abrera.iteOverdueOrUnfavorable.status).toBe('suppressed_for_privacy');
    expect(abrera.iteOverdueOrUnfavorable.value).toBeNull();

    // Check honest out_of_coverage for substandard housing without municipal registry
    const madrid = body.items.find((i: any) => i.municipalityCode === '28079');
    expect(madrid).toBeDefined();
    expect(madrid.iteOverdueOrUnfavorable.status).toBe('ok');
    expect(madrid.iteOverdueOrUnfavorable.sourceDate).toBe('2026-10-01');
    expect(madrid.substandardHousingSignals.status).toBe('out_of_coverage');
    expect(madrid.substandardHousingSignals.coveragePct).toBe(0);

    // Ensure no cadastral references or PII leaked anywhere in payload
    const raw = JSON.stringify(body);
    expect(raw).not.toMatch(/[0-9]{7}[A-Z]{2}[0-9]{4}[A-Z]/);
  });

  it('filters stressed housing markets under Ley 12/2023', async () => {
    const res = await app.request('/api/v1/observatory/municipalities?stressedOnly=true');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.items.length).toBeGreaterThan(0);
    expect(body.items.every((i: any) => i.isStressedMarket === true)).toBe(true);
  });

  it('returns RFC 7807 errors for invalid INE code or unknown municipality', async () => {
    const badCode = await app.request('/api/v1/observatory/municipalities/abc');
    expect(badCode.status).toBe(400);
    expect(badCode.headers.get('Content-Type')).toContain('application/problem+json');

    const missing = await app.request('/api/v1/observatory/municipalities/99999');
    expect(missing.status).toBe(404);
    expect(missing.headers.get('Content-Type')).toContain('application/problem+json');
  });

  it('exports open formats (CSV, JSON, GeoJSON) with aggregate headers', async () => {
    const csvRes = await app.request('/api/v1/observatory/export?format=csv');
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers.get('Content-Type')).toContain('text/csv');
    expect(csvRes.headers.get('X-OpenBarrio-Aggregate-Only')).toBe('true');
    const csv = await csvRes.text();
    expect(csv).toContain('municipality_code,municipality_name');
    expect(csv).toContain('28079');

    const geoRes = await app.request('/api/v1/observatory/export?format=geojson');
    expect(geoRes.status).toBe(200);
    expect(geoRes.headers.get('Content-Type')).toContain('application/geo+json');
    const geo = await geoRes.json();
    expect(geo.type).toBe('FeatureCollection');
    expect(geo.features.length).toBeGreaterThan(0);

    const badFmt = await app.request('/api/v1/observatory/export?format=xlsx');
    expect(badFmt.status).toBe(400);
    expect(badFmt.headers.get('Content-Type')).toContain('application/problem+json');
  });
});
