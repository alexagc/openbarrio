import {
  AIR_QUALITY_MAX_STATION_RADIUS_METERS,
  AIR_QUALITY_STATION_COVERAGE_PCT,
  AirQualityCategory,
  AirQualityData,
  LayerResult,
  layerOk,
  layerOutOfCoverage,
  layerUnavailable,
} from '@openbarrio/core';
import type { D1Database } from '../types/env.js';
import { IAirQualityProvider } from './types.js';
import { calculateHaversineDistanceMeters } from './connectivity.provider.js';

export const AIR_QUALITY_SOURCE_NAME = 'MITECO Red Oficial ICA';
export const CAMS_AIR_QUALITY_SOURCE_NAME = 'Copernicus CAMS (Malla Regional 10 km)';

export interface AirQualityStation {
  code: string;
  name: string;
  latitude: number;
  longitude: number;
  aqiIndex: number;
  category: AirQualityCategory;
  no2MicrogramsM3: number;
  pm25MicrogramsM3: number;
  pm10MicrogramsM3: number;
  o3MicrogramsM3?: number;
  so2MicrogramsM3?: number;
  sourceDate?: string;
}

interface AirQualityStationSqlRow {
  station_code: string;
  station_name: string;
  latitude: number;
  longitude: number;
  aqi_index: number;
  category: AirQualityCategory;
  no2_ug_m3: number | null;
  pm25_ug_m3: number | null;
  pm10_ug_m3: number | null;
  o3_ug_m3: number | null;
  so2_ug_m3: number | null;
  source_date: string;
}

interface CamsGridSqlRow {
  cell_id: string;
  grid_lat: number;
  grid_lon: number;
  aqi_index: number;
  category: AirQualityCategory;
  no2_ug_m3: number | null;
  pm25_ug_m3: number | null;
  pm10_ug_m3: number | null;
  o3_ug_m3: number | null;
  so2_ug_m3: number | null;
  source_date: string;
}

const DEFAULT_MITECO_STATIONS: AirQualityStation[] = [
  {
    code: '28079035',
    name: 'Madrid - Plaza del Carmen',
    latitude: 40.4192,
    longitude: -3.7032,
    aqiIndex: 28,
    category: 'GOOD',
    no2MicrogramsM3: 24,
    pm25MicrogramsM3: 8,
    pm10MicrogramsM3: 14,
    o3MicrogramsM3: 48,
    so2MicrogramsM3: 3,
    sourceDate: '2026-11-24',
  },
  {
    code: '08019043',
    name: 'Barcelona - Eixample',
    latitude: 41.3853,
    longitude: 2.1538,
    aqiIndex: 35,
    category: 'FAIR',
    no2MicrogramsM3: 32,
    pm25MicrogramsM3: 11,
    pm10MicrogramsM3: 19,
    o3MicrogramsM3: 44,
    so2MicrogramsM3: 4,
    sourceDate: '2026-11-24',
  },
  {
    code: '46250047',
    name: 'València - Av. França',
    latitude: 39.4580,
    longitude: -0.3480,
    aqiIndex: 22,
    category: 'GOOD',
    no2MicrogramsM3: 18,
    pm25MicrogramsM3: 7,
    pm10MicrogramsM3: 12,
    o3MicrogramsM3: 52,
    so2MicrogramsM3: 2.5,
    sourceDate: '2026-11-24',
  },
  {
    code: '41091002',
    name: 'Sevilla - Torneo',
    latitude: 37.3980,
    longitude: -6.0020,
    aqiIndex: 25,
    category: 'GOOD',
    no2MicrogramsM3: 20,
    pm25MicrogramsM3: 8,
    pm10MicrogramsM3: 13,
    o3MicrogramsM3: 56,
    so2MicrogramsM3: 3.2,
    sourceDate: '2026-11-24',
  },
  {
    code: '50297001',
    name: 'Zaragoza - Renovales',
    latitude: 41.6370,
    longitude: -0.8890,
    aqiIndex: 21,
    category: 'GOOD',
    no2MicrogramsM3: 16,
    pm25MicrogramsM3: 6,
    pm10MicrogramsM3: 11,
    o3MicrogramsM3: 49,
    so2MicrogramsM3: 2.8,
    sourceDate: '2026-11-24',
  },
  {
    code: '48020061',
    name: 'Bilbao - Mazarredo',
    latitude: 43.2660,
    longitude: -2.9350,
    aqiIndex: 24,
    category: 'GOOD',
    no2MicrogramsM3: 19,
    pm25MicrogramsM3: 7.5,
    pm10MicrogramsM3: 13,
    o3MicrogramsM3: 45,
    so2MicrogramsM3: 3.1,
    sourceDate: '2026-11-24',
  },
];

export interface AirQualityProviderOptions {
  db?: D1Database;
  apiUrl?: string;
  timeoutMs?: number;
  maxStationRadiusMeters?: number;
}

/**
 * Air Quality Provider querying official MITECO monitoring stations within a strict <= 15 km
 * representativeness radius (no spatial interpolation), with optional Copernicus CAMS 0.1 deg
 * regional model fallback when `air_quality_cams_grid` is populated.
 */
export class AirQualityProvider implements IAirQualityProvider {
  private db?: D1Database;
  private readonly fallbackStations: AirQualityStation[];
  private readonly maxStationRadiusMeters: number;

  constructor(options: AirQualityProviderOptions = {}) {
    this.db = options.db;
    this.fallbackStations = [...DEFAULT_MITECO_STATIONS];
    this.maxStationRadiusMeters =
      options.maxStationRadiusMeters ?? AIR_QUALITY_MAX_STATION_RADIUS_METERS;
  }

  setDatabase(db: D1Database): void {
    this.db = db;
  }

  async getAirQualityData(latitude: number, longitude: number): Promise<LayerResult<AirQualityData>> {
    return this.getAirQuality(latitude, longitude);
  }

  async getAirQuality(latitude: number, longitude: number): Promise<LayerResult<AirQualityData>> {
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || (latitude === 0 && longitude === 0)) {
      return layerOutOfCoverage(AIR_QUALITY_SOURCE_NAME, {
        reason: 'no_coverage',
        coveragePct: AIR_QUALITY_STATION_COVERAGE_PCT,
      });
    }

    if (this.db) {
      try {
        const latDelta = this.maxStationRadiusMeters / 111_132;
        const cosLat = Math.max(0.2, Math.abs(Math.cos((latitude * Math.PI) / 180)));
        const lonDelta = this.maxStationRadiusMeters / (111_132 * cosLat);
        const stRes = await this.db
          .prepare(
            `SELECT station_code, station_name, latitude, longitude, aqi_index, category,
                    no2_ug_m3, pm25_ug_m3, pm10_ug_m3, o3_ug_m3, so2_ug_m3, source_date
             FROM air_quality_stations
             WHERE latitude BETWEEN ? AND ? AND longitude BETWEEN ? AND ?`
          )
          .bind(latitude - latDelta, latitude + latDelta, longitude - lonDelta, longitude + lonDelta)
          .all<AirQualityStationSqlRow>();

        const candidates = stRes?.results ?? [];
        let nearest: AirQualityStationSqlRow | undefined;
        let minDistance = Infinity;
        for (const row of candidates) {
          const dist = calculateHaversineDistanceMeters(
            latitude,
            longitude,
            Number(row.latitude),
            Number(row.longitude)
          );
          if (dist < minDistance) {
            minDistance = dist;
            nearest = row;
          }
        }

        if (nearest && minDistance <= this.maxStationRadiusMeters) {
          return layerOk(
            AIR_QUALITY_SOURCE_NAME,
            {
              aqiIndex: Number(nearest.aqi_index),
              category: nearest.category,
              stationName: nearest.station_name,
              stationCode: nearest.station_code,
              stationDistanceMeters: Math.round(minDistance),
              resolution: 'station_point',
              sourceDate: nearest.source_date,
              maxRepresentativenessMeters: this.maxStationRadiusMeters,
              informativeOnly: false,
              ...(nearest.no2_ug_m3 !== null ? { no2MicrogramsM3: Number(nearest.no2_ug_m3) } : {}),
              ...(nearest.pm25_ug_m3 !== null ? { pm25MicrogramsM3: Number(nearest.pm25_ug_m3) } : {}),
              ...(nearest.pm10_ug_m3 !== null ? { pm10MicrogramsM3: Number(nearest.pm10_ug_m3) } : {}),
              ...(nearest.o3_ug_m3 !== null ? { o3MicrogramsM3: Number(nearest.o3_ug_m3) } : {}),
              ...(nearest.so2_ug_m3 !== null ? { so2MicrogramsM3: Number(nearest.so2_ug_m3) } : {}),
            },
            {
              sourceDate: nearest.source_date,
              verifiedAt: nearest.source_date,
              granularity: 'station_point',
              coveragePct: AIR_QUALITY_STATION_COVERAGE_PCT,
            }
          );
        }

        // Optional Copernicus CAMS 0.1 deg (~10 x 10 km) rural fallback (informativeOnly: true)
        const gridLat = Number(latitude.toFixed(1));
        const gridLon = Number(longitude.toFixed(1));
        const camsRow = await this.db
          .prepare(
            `SELECT cell_id, grid_lat, grid_lon, aqi_index, category,
                    no2_ug_m3, pm25_ug_m3, pm10_ug_m3, o3_ug_m3, so2_ug_m3, source_date
             FROM air_quality_cams_grid
             WHERE ABS(grid_lat - ?) <= 0.06 AND ABS(grid_lon - ?) <= 0.06
             ORDER BY ((grid_lat - ?) * (grid_lat - ?) + (grid_lon - ?) * (grid_lon - ?)) ASC
             LIMIT 1`
          )
          .bind(gridLat, gridLon, gridLat, gridLat, gridLon, gridLon)
          .first<CamsGridSqlRow>();

        if (camsRow) {
          return layerOk(
            CAMS_AIR_QUALITY_SOURCE_NAME,
            {
              aqiIndex: Number(camsRow.aqi_index),
              category: camsRow.category,
              stationName: `Copernicus CAMS (${camsRow.grid_lat.toFixed(1)}°, ${camsRow.grid_lon.toFixed(1)}°)`,
              stationCode: camsRow.cell_id,
              resolution: 'cams_grid_10km',
              sourceDate: camsRow.source_date,
              informativeOnly: true,
              ...(camsRow.no2_ug_m3 !== null ? { no2MicrogramsM3: Number(camsRow.no2_ug_m3) } : {}),
              ...(camsRow.pm25_ug_m3 !== null ? { pm25MicrogramsM3: Number(camsRow.pm25_ug_m3) } : {}),
              ...(camsRow.pm10_ug_m3 !== null ? { pm10MicrogramsM3: Number(camsRow.pm10_ug_m3) } : {}),
              ...(camsRow.o3_ug_m3 !== null ? { o3MicrogramsM3: Number(camsRow.o3_ug_m3) } : {}),
              ...(camsRow.so2_ug_m3 !== null ? { so2MicrogramsM3: Number(camsRow.so2_ug_m3) } : {}),
            },
            {
              sourceDate: camsRow.source_date,
              verifiedAt: camsRow.source_date,
              granularity: 'cams_grid_10km',
            }
          );
        }

        return layerOutOfCoverage(AIR_QUALITY_SOURCE_NAME, {
          reason: 'no_coverage',
          coveragePct: AIR_QUALITY_STATION_COVERAGE_PCT,
        });
      } catch (err) {
        console.warn('[AirQualityProvider] D1 query failed:', (err as Error)?.message);
        return layerUnavailable(AIR_QUALITY_SOURCE_NAME, 'upstream_error');
      }
    }

    let nearest: AirQualityStation | undefined;
    let minDistance = Infinity;
    for (const station of this.fallbackStations) {
      const dist = calculateHaversineDistanceMeters(
        latitude,
        longitude,
        station.latitude,
        station.longitude
      );
      if (dist < minDistance) {
        minDistance = dist;
        nearest = station;
      }
    }

    if (nearest && minDistance <= this.maxStationRadiusMeters) {
      return layerOk(
        AIR_QUALITY_SOURCE_NAME,
        {
          aqiIndex: nearest.aqiIndex,
          category: nearest.category,
          stationName: nearest.name,
          stationCode: nearest.code,
          stationDistanceMeters: Math.round(minDistance),
          resolution: 'station_point',
          sourceDate: nearest.sourceDate,
          maxRepresentativenessMeters: this.maxStationRadiusMeters,
          informativeOnly: false,
          no2MicrogramsM3: nearest.no2MicrogramsM3,
          pm25MicrogramsM3: nearest.pm25MicrogramsM3,
          pm10MicrogramsM3: nearest.pm10MicrogramsM3,
          o3MicrogramsM3: nearest.o3MicrogramsM3,
          so2MicrogramsM3: nearest.so2MicrogramsM3,
        },
        {
          sourceDate: nearest.sourceDate,
          verifiedAt: nearest.sourceDate,
          granularity: 'station_point',
          coveragePct: AIR_QUALITY_STATION_COVERAGE_PCT,
        }
      );
    }

    return layerOutOfCoverage(AIR_QUALITY_SOURCE_NAME, {
      reason: 'no_coverage',
      coveragePct: AIR_QUALITY_STATION_COVERAGE_PCT,
    });
  }
}

export { AirQualityProvider as D1AirQualityProvider };

/**
 * Deterministic In-Memory Mock Air Quality Provider enforcing <= 15 km radius.
 */
export class MockAirQualityProvider implements IAirQualityProvider {
  private readonly overrides: Map<string, LayerResult<AirQualityData>> = new Map();
  private readonly stations: AirQualityStation[] = [...DEFAULT_MITECO_STATIONS];
  private readonly maxStationRadiusMeters = AIR_QUALITY_MAX_STATION_RADIUS_METERS;

  setOverride(key: string, data: AirQualityData | LayerResult<AirQualityData>): void {
    this.overrides.set(
      key,
      'status' in data
        ? data
        : layerOk(AIR_QUALITY_SOURCE_NAME, {
            resolution: 'station_point',
            maxRepresentativenessMeters: this.maxStationRadiusMeters,
            informativeOnly: false,
            ...data,
          })
    );
  }

  async getAirQualityData(latitude: number, longitude: number): Promise<LayerResult<AirQualityData>> {
    return this.getAirQuality(latitude, longitude);
  }

  async getAirQuality(latitude: number, longitude: number): Promise<LayerResult<AirQualityData>> {
    if (latitude === 0 && longitude === 0) {
      return layerOutOfCoverage(AIR_QUALITY_SOURCE_NAME, {
        reason: 'no_coverage',
        coveragePct: AIR_QUALITY_STATION_COVERAGE_PCT,
      });
    }

    const coordKey = `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
    if (this.overrides.has(coordKey)) {
      return this.overrides.get(coordKey)!;
    }

    let nearest: AirQualityStation | undefined;
    let minDistance = Infinity;
    for (const station of this.stations) {
      const dist = calculateHaversineDistanceMeters(
        latitude,
        longitude,
        station.latitude,
        station.longitude
      );
      if (dist < minDistance) {
        minDistance = dist;
        nearest = station;
      }
    }

    if (nearest && minDistance <= this.maxStationRadiusMeters) {
      return layerOk(
        AIR_QUALITY_SOURCE_NAME,
        {
          aqiIndex: nearest.aqiIndex,
          category: nearest.category,
          stationName: nearest.name,
          stationCode: nearest.code,
          stationDistanceMeters: Math.round(minDistance),
          resolution: 'station_point',
          sourceDate: nearest.sourceDate,
          maxRepresentativenessMeters: this.maxStationRadiusMeters,
          informativeOnly: false,
          no2MicrogramsM3: nearest.no2MicrogramsM3,
          pm25MicrogramsM3: nearest.pm25MicrogramsM3,
          pm10MicrogramsM3: nearest.pm10MicrogramsM3,
          o3MicrogramsM3: nearest.o3MicrogramsM3,
          so2MicrogramsM3: nearest.so2MicrogramsM3,
        },
        {
          sourceDate: nearest.sourceDate,
          verifiedAt: nearest.sourceDate,
          granularity: 'station_point',
          coveragePct: AIR_QUALITY_STATION_COVERAGE_PCT,
        }
      );
    }

    return layerOutOfCoverage(AIR_QUALITY_SOURCE_NAME, {
      reason: 'no_coverage',
      coveragePct: AIR_QUALITY_STATION_COVERAGE_PCT,
    });
  }
}
