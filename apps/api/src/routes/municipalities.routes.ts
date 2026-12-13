import { Hono } from 'hono';
import { IMunicipalityProvider } from '../providers/types.js';
import { InvalidParametersError, MunicipalityNotFoundError } from '../errors/problem-details.js';
import type { CloudflareEnv } from '../types/env.js';

export function createMunicipalitiesRoutes(
  municipalityProvider: IMunicipalityProvider
): Hono<{ Bindings: CloudflareEnv }> {
  const router = new Hono<{ Bindings: CloudflareEnv }>();

  /**
   * GET /api/v1/municipalities
   * Search or list Spanish municipalities for programmatic directory.
   */
  router.get('/', async (c) => {
    const query = c.req.query('q') || c.req.query('query') || undefined;
    const province = c.req.query('province') || undefined;
    const rawPage = c.req.query('page');
    const rawLimit = c.req.query('limit');
    const page = rawPage ? parseInt(rawPage, 10) : 1;
    const limit = rawLimit ? parseInt(rawLimit, 10) : 20;

    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new InvalidParametersError(
        'Invalid pagination parameters for municipalities listing',
        [
          ...(Number.isInteger(page) && page >= 1 ? [] : [{ name: 'page', reason: 'Must be an integer >= 1' }]),
          ...(Number.isInteger(limit) && limit >= 1 && limit <= 100
            ? []
            : [{ name: 'limit', reason: 'Must be an integer between 1 and 100' }]),
        ],
        c.req.path
      );
    }

    const result = await municipalityProvider.listMunicipalities({
      query,
      province,
      page,
      limit,
    });

    c.header('Cache-Control', 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=43200');
    return c.json(result, 200);
  });

  /**
   * GET /api/v1/municipalities/:slugOrCode
   * Get detailed municipal statistics and civic intelligence.
   */
  router.get('/:slugOrCode', async (c) => {
    const slugOrCode = c.req.param('slugOrCode');
    if (!slugOrCode || slugOrCode.trim().length === 0) {
      throw new InvalidParametersError(
        'Missing municipality identifier',
        [{ name: 'slugOrCode', reason: 'Municipality slug or 5-digit INE code is required' }],
        c.req.path
      );
    }

    try {
      const detail = await municipalityProvider.getBySlugOrCode(slugOrCode);
      c.header('Cache-Control', 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=43200');
      return c.json(detail, 200);
    } catch {
      throw new MunicipalityNotFoundError(slugOrCode, c.req.path);
    }
  });

  return router;
}
