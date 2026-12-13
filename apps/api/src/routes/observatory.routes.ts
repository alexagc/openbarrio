import { Hono } from 'hono';
import { Value } from '@sinclair/typebox/value';
import {
  OBSERVATORY_K_ANONYMITY_THRESHOLD,
  ObservatoryExportFormat,
  ObservatoryExportFormatSchema,
  ObservatoryQuery,
  ObservatoryQuerySchema,
  serializeObservatoryCsv,
  serializeObservatoryGeoJson,
  serializeObservatoryJson,
} from '@openbarrio/core';
import { IObservatoryProvider } from '../providers/types.js';
import { InvalidParametersError, MunicipalityNotFoundError } from '../errors/problem-details.js';
import type { CloudflareEnv } from '../types/env.js';

export function createObservatoryRoutes(
  observatoryProvider: IObservatoryProvider
): Hono<{ Bindings: CloudflareEnv }> {
  const router = new Hono<{ Bindings: CloudflareEnv }>();

  /**
   * GET /api/v1/observatory/municipalities
   * Lists aggregated, k-anonymized municipal housing observatory records.
   */
  router.get('/municipalities', async (c) => {
    const raw = c.req.query();
    const candidate: Record<string, unknown> = {
      ...(raw.q ? { q: raw.q } : {}),
      ...(raw.province ? { province: raw.province } : {}),
      ...(raw.stressedOnly !== undefined ? { stressedOnly: raw.stressedOnly === 'true' || raw.stressedOnly === '1' } : {}),
      ...(raw.page !== undefined ? { page: Number(raw.page) } : {}),
      ...(raw.limit !== undefined ? { limit: Number(raw.limit) } : {}),
    };

    const parsed = Value.Convert(ObservatoryQuerySchema, candidate) as ObservatoryQuery;
    const errors = [...Value.Errors(ObservatoryQuerySchema, parsed)];
    if (errors.length > 0) {
      throw new InvalidParametersError(
        'Invalid observatory query parameters',
        errors.map((err) => ({
          name: err.path.replace(/^\//, '') || 'query',
          reason: err.message,
        })),
        c.req.path
      );
    }

    const result = await observatoryProvider.listMunicipalities({
      q: parsed.q,
      province: parsed.province,
      stressedOnly: parsed.stressedOnly,
      page: parsed.page ?? 1,
      limit: parsed.limit ?? 20,
    });

    c.header('Cache-Control', 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=43200');
    return c.json(
      {
        items: result.items,
        total: result.total,
        page: result.page,
        limit: result.limit,
        kAnonymityThreshold: OBSERVATORY_K_ANONYMITY_THRESHOLD,
        aggregateOnlyNotice: true,
        generatedAt: new Date().toISOString(),
      },
      200
    );
  });

  /**
   * GET /api/v1/observatory/municipalities/:code
   * Returns aggregated observatory metrics for a single 5-digit INE municipality code.
   */
  router.get('/municipalities/:code', async (c) => {
    const code = (c.req.param('code') || '').trim();
    if (!/^[0-9]{5}$/.test(code)) {
      throw new InvalidParametersError(
        'Invalid 5-digit INE municipality code',
        [{ name: 'code', reason: 'Must be a 5-digit numeric INE municipality code' }],
        c.req.path
      );
    }

    const record = await observatoryProvider.getByMunicipalityCode(code);
    if (!record) {
      throw new MunicipalityNotFoundError(code, c.req.path);
    }

    c.header('Cache-Control', 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=43200');
    return c.json(record, 200);
  });

  /**
   * GET /api/v1/observatory/export?format=csv|json|geojson
   * Exports k-anonymized municipal observatory aggregates in open formats.
   */
  router.get('/export', async (c) => {
    const formatRaw = (c.req.query('format') || 'json').toLowerCase();
    if (!Value.Check(ObservatoryExportFormatSchema, formatRaw)) {
      throw new InvalidParametersError(
        'Unsupported observatory export format',
        [{ name: 'format', reason: 'Must be one of: csv, json, geojson' }],
        c.req.path
      );
    }
    const format = formatRaw as ObservatoryExportFormat;
    const q = c.req.query('q') || undefined;
    const province = c.req.query('province') || undefined;
    const stressedOnly = c.req.query('stressedOnly') === 'true' || c.req.query('stressedOnly') === '1';

    const records = await observatoryProvider.exportAll({ q, province, stressedOnly });
    c.header('Cache-Control', 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=43200');
    c.header('X-OpenBarrio-Aggregate-Only', 'true');

    if (format === 'csv') {
      c.header('Content-Type', 'text/csv; charset=utf-8');
      c.header('Content-Disposition', 'attachment; filename="openbarrio-observatory.csv"');
      return c.body(serializeObservatoryCsv(records), 200);
    }

    if (format === 'geojson') {
      c.header('Content-Type', 'application/geo+json; charset=utf-8');
      c.header('Content-Disposition', 'attachment; filename="openbarrio-observatory.geojson"');
      return c.body(serializeObservatoryGeoJson(records), 200);
    }

    c.header('Content-Type', 'application/json; charset=utf-8');
    c.header('Content-Disposition', 'attachment; filename="openbarrio-observatory.json"');
    return c.body(serializeObservatoryJson(records), 200);
  });

  return router;
}
