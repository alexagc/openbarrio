import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import { Hono } from 'hono';
import { buildApp } from '../../src/app.js';
import { createProviders } from '../../src/providers/index.js';
import { resetRateLimiter } from '../../src/middleware/rate-limit.middleware.js';
import { clearEdgeMemoryCache } from '../../src/middleware/cache.middleware.js';

describe('Hono Audit Routes Integration', () => {
  let app: Hono;

  beforeAll(() => {
    // Explicitly use mock providers for isolated deterministic integration testing
    const providers = createProviders({ useMocks: true });
    app = buildApp({ providers }) as any;
  });

  beforeEach(() => {
    resetRateLimiter();
    clearEdgeMemoryCache();
  });

  describe('GET /health', () => {
    it('returns 200 OK with health status', async () => {
      const response = await app.request('/health');

      expect(response.status).toBe(200);
      const json = await response.json();
      expect(json.status).toBe('ok');
      expect(json.service).toBe('openbarrio-api');
    });
  });

  describe('GET /docs/json', () => {
    it('serves OpenAPI 3.0 specification exposing audit endpoints and schemas', async () => {
      const response = await app.request('/docs/json');

      expect(response.status).toBe(200);
      const openapi = await response.json();
      expect(openapi.openapi).toMatch(/^3\./);
      expect(openapi.paths['/api/v1/audit/coords']).toBeDefined();
      expect(openapi.paths['/api/v1/audit/refcat/{refcat}']).toBeDefined();
    });
  });

  describe('GET /api/v1/audit/coords', () => {
    it('returns 200 with complete due diligence audit report for valid coordinates', async () => {
      const response = await app.request('/api/v1/audit/coords?lat=40.42028&lon=-3.70379');

      expect(response.status).toBe(200);
      const report = await response.json();

      expect(report.id).toBeDefined();
      expect(report.generatedAt).toBeDefined();
      expect(report.property.cadastralReference).toBe('9872023VH5797S0001WX');
      expect(report.property.address.municipality).toBe('Madrid');
      expect(report.neighborhood.censusSectionCode).toBe('2807901001');
      expect(report.neighborhood.averageNetHouseholdIncomeEur).toBeGreaterThan(0);
      expect(report.environment.noise).toBeDefined();
      expect(report.environment.noise.dayEveningNightDecibels).toBeGreaterThan(0);
      expect(report.environment.floodRisk).toBeDefined();
      expect(report.environment.floodRisk.level).toBeDefined();
      expect(report.environment.airQuality).toBeDefined();
      expect(report.environment.airQuality.aqiIndex).toBeGreaterThan(0);
      expect(report.rentalBenchmark).toBeDefined();
      expect(report.rentalBenchmark.officialRangeLowerEurM2).toBeGreaterThan(0);
      expect(report.rentalBenchmark.officialRangeUpperEurM2).toBeGreaterThan(
        report.rentalBenchmark.officialRangeLowerEurM2
      );
      expect(report.rentalBenchmark.isStressedHousingZone).toBe(false);

      // v0.3.0 15-Minute Civic Connectivity
      expect(report.connectivity).toBeDefined();
      expect(report.connectivity.walkScore15Min).toBeGreaterThanOrEqual(0);
      expect(report.connectivity.walkScore15Min).toBeLessThanOrEqual(100);
      expect(report.connectivity.facilitiesWithin15MinCount).toBeGreaterThan(0);
      expect(report.connectivity.nearestTransit).toBeDefined();
      expect(report.connectivity.nearestHealthcare).toBeDefined();

      // v0.3.0 Urban Planning
      expect(report.urbanPlanning).toBeDefined();
      expect(report.urbanPlanning.landClassification).toBe('URBAN_CONSOLIDATED');
      expect(report.urbanPlanning.isStressedHousingZone).toBe(false);

      // v0.3.0 5-Pillar Barrio Score & Subscores
      expect(report.score.overallScore).toBeGreaterThanOrEqual(0);
      expect(report.score.overallScore).toBeLessThanOrEqual(100);
      expect(report.score.subscores).toBeDefined();
      expect(report.score.subscores.building).toBeGreaterThanOrEqual(0);
      expect(report.score.subscores.connectivity).toBeGreaterThanOrEqual(0);
      expect(report.score.subscores.environmental).toBeGreaterThanOrEqual(0);
      expect(report.score.subscores.socioeconomic).toBeGreaterThanOrEqual(0);
      expect(report.score.subscores.urbanPlanning).toBeGreaterThanOrEqual(0);
      expect(report.score.keyHighlights.length).toBeGreaterThan(0);

      // v1.7.0 Citizen Security context (informative only)
      expect(report.security).toBeDefined();
      expect(report.security.granularity).toBe('municipality');
      expect(report.security.informativeOnly).toBe(true);
      expect(report.layers.security.status).toBe('ok');

      // v0.4.0 Building CapEx & Community Risk Intelligence
      expect(report.capex).toBeDefined();
      expect(report.capex.buildingAgeYears).toBeGreaterThan(0);
      expect(report.capex.iteStatus).toBeDefined();
      expect(report.capex.capexRiskScore).toBeGreaterThanOrEqual(0);
      expect(report.capex.estimatedCommunityExpenseRangeEurMonth.min).toBeGreaterThan(0);

      // v0.7.0 Energy Performance Certificate (CEE)
      expect(report.energy).toBeDefined();
      expect(report.energy.ratingEmissions).toBeDefined();
      expect(report.energy.ratingConsumption).toBeDefined();

      // v0.7.0 Longitudinal Market Trends
      expect(report.marketTrends).toBeDefined();
      expect(report.marketTrends.timeSeries.length).toBeGreaterThan(0);
      expect(report.marketTrends.summary).toBeDefined();
    });

    it('returns 400 Bad Request with RFC 7807 Problem Details on invalid coordinates query', async () => {
      const response = await app.request('/api/v1/audit/coords?lat=999&lon=-3.70379');

      expect(response.status).toBe(400);
      expect(response.headers.get('content-type')).toContain('application/problem+json');

      const problem = await response.json();
      expect(problem.type).toBe('https://openbarrio.org/errors/invalid-parameters');
      expect(problem.title).toBe('Invalid Request Parameters');
      expect(problem.status).toBe(400);
      expect(problem.instance).toBe('/api/v1/audit/coords?lat=999&lon=-3.70379');
      expect(problem.invalidParams).toBeDefined();
    });

    it('returns 404 Not Found with RFC 7807 when coordinates do not match any property', async () => {
      const response = await app.request('/api/v1/audit/coords?lat=0&lon=0');

      expect(response.status).toBe(404);
      expect(response.headers.get('content-type')).toContain('application/problem+json');

      const problem = await response.json();
      expect(problem.type).toBe('https://openbarrio.org/errors/cadastral-not-found');
      expect(problem.status).toBe(404);
    });
  });

  describe('GET /api/v1/audit/refcat/:refcat', () => {
    it('returns 200 with complete report for existing cadastral reference', async () => {
      const response = await app.request('/api/v1/audit/refcat/9872023VH5797S0001WX');

      expect(response.status).toBe(200);
      const report = await response.json();

      expect(report.property.cadastralReference).toBe('9872023VH5797S0001WX');
      expect(report.property.building.constructionYear).toBe(1924);
      expect(report.rentalBenchmark).toBeDefined();
      expect(report.rentalBenchmark.estimatedMonthlyRentLowerEur).toBeGreaterThan(0);
      expect(report.rentalBenchmark.estimatedMonthlyRentUpperEur).toBeGreaterThan(
        report.rentalBenchmark.estimatedMonthlyRentLowerEur
      );
      expect(report.environment.floodRisk.level).toBeDefined();
      expect(report.environment.noise.category).toBeDefined();

      // v0.3.0 connectivity & urban planning verification
      expect(report.connectivity).toBeDefined();
      expect(report.connectivity.walkScore15Min).toBeGreaterThanOrEqual(0);
      expect(report.urbanPlanning).toBeDefined();
      expect(report.urbanPlanning.landClassification).toBe('URBAN_CONSOLIDATED');

      // v0.3.0 5 calibrated subscores
      expect(report.score.overallScore).toBeGreaterThanOrEqual(0);
      expect(report.score.subscores).toBeDefined();
      expect(report.score.subscores.building).toBeGreaterThanOrEqual(0);
      expect(report.score.subscores.connectivity).toBeGreaterThanOrEqual(0);
      expect(report.score.subscores.environmental).toBeGreaterThanOrEqual(0);
      expect(report.score.subscores.socioeconomic).toBeGreaterThanOrEqual(0);
      expect(report.score.subscores.urbanPlanning).toBeGreaterThanOrEqual(0);

      // v1.7.0 Citizen Security context (informative only)
      expect(report.security).toBeDefined();
      expect(report.security.granularity).toBe('municipality');
      expect(report.security.informativeOnly).toBe(true);
      expect(report.layers.security.status).toBe('ok');

      // v0.4.0 Building CapEx & Community Risk Intelligence
      expect(report.capex).toBeDefined();
      expect(report.capex.iteStatus).toBe('mandatory_overdue');
      expect(report.capex.iteRequired).toBe(true);
      expect(report.capex.accessibilityRisk).toBe('high');
      expect(report.capex.capexRiskScore).toBeLessThan(50);
    });

    it('returns 200 with complete report for Barcelona stressed housing zone', async () => {
      const response = await app.request('/api/v1/audit/refcat/08019A002000050000AB');

      expect(response.status).toBe(200);
      const report = await response.json();

      expect(report.property.address.municipality).toBe('Barcelona');
      expect(report.urbanPlanning).toBeUndefined();
      expect(report.layers.urbanPlanning.status).toBe('out_of_coverage');
      expect(report.layers.urbanPlanning.coveragePct).toBeCloseTo(3.02, 2);
      expect(report.rentalBenchmark.isStressedHousingZone).toBe(true);
      expect(report.connectivity.walkScore15Min).toBeGreaterThan(50);
      expect(report.score.subscores.connectivity).toBeGreaterThan(0);
      expect(report.capex).toBeDefined();
    });

    it('returns 200 with complete report when refcat contains spaces or hyphens', async () => {
      const response = await app.request('/api/v1/audit/refcat/9872023%20VH5797S%200001%20WX');

      expect(response.status).toBe(200);
      const report = await response.json();
      expect(report.property.cadastralReference).toBe('9872023VH5797S0001WX');
    });

    it('returns 404 Not Found with RFC 7807 for non-existent cadastral reference', async () => {
      const response = await app.request('/api/v1/audit/refcat/00000000000000');

      expect(response.status).toBe(404);
      expect(response.headers.get('content-type')).toContain('application/problem+json');

      const problem = await response.json();
      expect(problem.type).toBe('https://openbarrio.org/errors/cadastral-not-found');
      expect(problem.status).toBe(404);
      expect(problem.detail).toContain('00000000000000');
    });

    it('returns 400 Bad Request with RFC 7807 when refcat violates format schema', async () => {
      const response = await app.request('/api/v1/audit/refcat/invalid-chars!');

      expect(response.status).toBe(400);
      expect(response.headers.get('content-type')).toContain('application/problem+json');

      const problem = await response.json();
      expect(problem.type).toBe('https://openbarrio.org/errors/invalid-parameters');
      expect(problem.status).toBe(400);
    });
  });

  describe('GET /api/v1/tiles/miteco', () => {
    const dummyPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

    beforeEach(() => {
      vi.spyOn(globalThis, 'fetch').mockImplementation(async (info: RequestInfo | URL) => {
        const url = typeof info === 'string' ? info : info instanceof URL ? info.href : (info as Request).url;
        if (url.includes('miteco.gob.es') || url.includes('ine.es')) {
          return new Response(dummyPng, {
            status: 200,
            headers: { 'Content-Type': 'image/png' },
          });
        }
        return new Response(dummyPng, { status: 200, headers: { 'Content-Type': 'image/png' } });
      });
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('returns image/png with CORS for MITECO noise proxy endpoint', async () => {
      const response = await app.request(
        '/api/v1/tiles/miteco/noise?bbox=-412554,4926988,-412054,4927488&width=256&height=256'
      );

      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toContain('image/png');
      expect(response.headers.get('access-control-allow-origin')).toBe('*');
    });

    it('returns image/png with CORS for MITECO flood proxy endpoint', async () => {
      const response = await app.request(
        '/api/v1/tiles/miteco/flood?bbox=-412554,4926988,-412054,4927488&width=256&height=256'
      );

      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toContain('image/png');
      expect(response.headers.get('access-control-allow-origin')).toBe('*');
    });

    it('returns image/png with CORS for INE income ADRH proxy endpoint', async () => {
      const response = await app.request(
        '/api/v1/tiles/ine/income?bbox=-412554,4926988,-412054,4927488&width=256&height=256'
      );

      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toContain('image/png');
      expect(response.headers.get('access-control-allow-origin')).toBe('*');
    });
  });

  describe('GET /api/v1/audit/refcat/:refcat/units', () => {
    it('returns 200 with CadastralUnitsResponse for valid 14-char parcel reference', async () => {
      const response = await app.request('/api/v1/audit/refcat/9872023VH5797S/units');

      expect(response.status).toBe(200);
      const data = await response.json();

      expect(data.parcelCadastralReference).toBe('9872023VH5797S');
      expect(data.totalUnits).toBeGreaterThan(0);
      expect(Array.isArray(data.units)).toBe(true);
      expect(data.units.length).toBeGreaterThan(0);

      const firstUnit = data.units[0];
      expect(firstUnit.cadastralReference).toMatch(/^9872023VH5797S/);
      expect(firstUnit.floor).toBeDefined();
      expect(firstUnit.door).toBeDefined();
      expect(firstUnit.use).toBeDefined();
      expect(firstUnit.builtSurfaceM2).toBeGreaterThan(0);
    });

    it('returns 200 with CadastralUnitsResponse for valid 20-char unit reference', async () => {
      const response = await app.request('/api/v1/audit/refcat/9872023VH5797S0001WX/units');

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.parcelCadastralReference).toBe('9872023VH5797S');
      expect(data.units.length).toBeGreaterThan(0);
    });

    it('returns RFC 7807 400 Problem Details for invalid cadastral reference parameter', async () => {
      const response = await app.request('/api/v1/audit/refcat/invalid-ref/units');

      expect(response.status).toBe(400);
      const problem = await response.json();
      expect(problem.type).toBe('https://openbarrio.org/errors/invalid-parameters');
      expect(problem.status).toBe(400);
    });

    it('returns RFC 7807 404 Problem Details when parcel is not found in Catastro', async () => {
      const response = await app.request('/api/v1/audit/refcat/0000000NOTFOUND/units');

      expect(response.status).toBe(404);
      const problem = await response.json();
      expect(problem.type).toBe('https://openbarrio.org/errors/cadastral-not-found');
      expect(problem.status).toBe(404);
    });
  });

  describe('GET /api/v1/audit/geometry/surroundings (Phase 16)', () => {
    it('returns 200 OK with surrounding 3D buildings for cadastral reference', async () => {
      const response = await app.request(
        '/api/v1/audit/geometry/surroundings?refcat=9872023VH5797S0001WX'
      );

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.targetRefcat).toContain('9872023VH5797S');
      expect(Array.isArray(data.parcels)).toBe(true);
      expect(data.parcels.length).toBeGreaterThan(0);
      expect(data.parcels[0].heightMeters).toBeGreaterThan(0);
      expect(data.parcels[0].geometry.type).toBe('Polygon');
    });

    it('returns 200 OK with surrounding buildings for bounding box query', async () => {
      const response = await app.request(
        '/api/v1/audit/geometry/surroundings?bbox=-3.705,40.419,-3.702,40.421'
      );

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(Array.isArray(data.parcels)).toBe(true);
      expect(data.parcels.length).toBeGreaterThan(0);
    });

    it('returns 400 Problem Details when neither refcat nor bbox is provided', async () => {
      const response = await app.request('/api/v1/audit/geometry/surroundings');
      expect(response.status).toBe(400);
      const problem = await response.json();
      expect(problem.type).toBe('https://openbarrio.org/errors/invalid-parameters');
    });

    it('enriches full audit report with radon, vut, and fiscal calculations', async () => {
      const response = await app.request('/api/v1/audit/refcat/9872023VH5797S0001WX');
      expect(response.status).toBe(200);
      const report = await response.json();

      expect(report.radon).toBeDefined();
      expect(report.radon.municipalityZone).toBeDefined();
      expect(report.vut).toBeDefined();
      expect(report.vut.vutRatioPct).toBeDefined();
      expect(report.fiscal).toBeDefined();
      expect(report.fiscal.itpRatePct).toBe(6.0);
    });
  });
});
