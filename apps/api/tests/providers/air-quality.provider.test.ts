import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, it, expect } from 'vitest';
import {
  AirQualityProvider,
  MockAirQualityProvider,
} from '../../src/providers/air-quality.provider.js';
import { wrapSqliteAsD1 } from '../../src/db/sqlite-d1-adapter.js';

describe('Air Quality Provider (MITECO <= 15 km + Optional CAMS 10 km Grid)', () => {
  describe('AirQualityProvider', () => {
    const provider = new AirQualityProvider();

    it('resolves nearest physical MITECO station within <= 15 km with declared distance and resolution', async () => {
      const res = await provider.getAirQuality(40.42028, -3.70379);

      expect(res.status).toBe('ok');
      expect(res.data?.stationName).toContain('Madrid');
      expect(res.data?.resolution).toBe('station_point');
      expect(res.data?.stationDistanceMeters).toBeLessThanOrEqual(15_000);
      expect(res.data?.informativeOnly).toBe(false);
      expect(res.data?.aqiIndex).toBeGreaterThan(0);
    });

    it('returns out_of_coverage beyond 15 km when no CAMS grid is available (never interpolating stations)', async () => {
      const zero = await provider.getAirQuality(0, 0);
      expect(zero.status).toBe('out_of_coverage');
      expect(zero.data).toBeUndefined();

      // Toledo (~70 km from Madrid Plaza del Carmen) -> must not extrapolate beyond 15 km
      const toledo = await provider.getAirQuality(39.8628, -4.0273);
      expect(toledo.status).toBe('out_of_coverage');
      expect(toledo.coveragePct).toBeCloseTo(41.2, 1);
      expect(toledo.data).toBeUndefined();
    });

    it('falls back to Copernicus CAMS 10 km regional grid in D1 only when populated, flagged informativeOnly: true', async () => {
      const sqlite = new DatabaseSync(':memory:');
      const migPath = path.resolve(process.cwd(), 'migrations/0013_v170_deep_territory.sql');
      sqlite.exec(fs.readFileSync(migPath, 'utf8'));
      sqlite
        .prepare(
          `INSERT INTO air_quality_cams_grid
           (cell_id, grid_lat, grid_lon, aqi_index, category, no2_ug_m3, pm25_ug_m3, pm10_ug_m3, o3_ug_m3, so2_ug_m3, source_date)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run('CAMS_41.8_-2.5', 41.8, -2.5, 18, 'GOOD', 7.2, 5.1, 9.4, 58, 1.8, '2026-11-24');

      const d1Provider = new AirQualityProvider({ db: wrapSqliteAsD1(sqlite) });
      const res = await d1Provider.getAirQuality(41.77, -2.48);

      expect(res.status).toBe('ok');
      expect(res.data?.resolution).toBe('cams_grid_10km');
      expect(res.data?.informativeOnly).toBe(true);
      expect(res.data?.sourceDate).toBe('2026-11-24');
    });
  });

  describe('MockAirQualityProvider', () => {
    const mock = new MockAirQualityProvider();

    it('returns deterministic station reading within 15 km and out_of_coverage beyond', async () => {
      const valencia = await mock.getAirQuality(39.4699, -0.3735);
      expect(valencia.status).toBe('ok');
      expect(valencia.data?.stationName).toContain('València');
      expect(valencia.data?.resolution).toBe('station_point');

      const farRural = await mock.getAirQuality(41.766, -2.479);
      expect(farRural.status).toBe('out_of_coverage');
    });

    it('supports custom override by coordinate key', async () => {
      mock.setOverride('40.0000,-3.0000', {
        aqiIndex: 120,
        category: 'POOR',
        stationName: 'Custom Alert Station',
        no2MicrogramsM3: 95,
        pm25MicrogramsM3: 45,
        pm10MicrogramsM3: 75,
      });

      const res = await mock.getAirQuality(40.0, -3.0);
      expect(res.status).toBe('ok');
      expect(res.data?.category).toBe('POOR');
      expect(res.data?.stationName).toBe('Custom Alert Station');
    });
  });
});
