import { describe, it, expect } from 'vitest';
import { Value } from '@sinclair/typebox/value';
import {
  AIR_QUALITY_MAX_STATION_RADIUS_METERS,
  AIR_QUALITY_STATION_COVERAGE_PCT,
  AirQualityDataSchema,
  MunicipalSecurityDataSchema,
  OPEN_DATA_DEFAULT_COLUMNS,
  SECURITY_MUNICIPAL_COVERAGE_PCT,
  SECURITY_TRACTS_COVERAGE_PCT,
  URBAN_PLANNING_PILOT_COVERAGE_PCT,
  URBAN_PLANNING_PILOT_MUNIS_PCT,
  URBAN_PLANNING_PILOT_TRACTS_PCT,
  UrbanPlanningDataSchema,
} from '../src/index.js';

describe('v1.7.0 Deep Territory Contracts', () => {
  it('exposes real measured coverage constants', () => {
    expect(URBAN_PLANNING_PILOT_COVERAGE_PCT).toBe(3.02);
    expect(URBAN_PLANNING_PILOT_MUNIS_PCT).toBe(5.3);
    expect(URBAN_PLANNING_PILOT_TRACTS_PCT).toBe(16.93);
    expect(SECURITY_MUNICIPAL_COVERAGE_PCT).toBe(5.3);
    expect(SECURITY_TRACTS_COVERAGE_PCT).toBe(62.32);
    expect(AIR_QUALITY_STATION_COVERAGE_PCT).toBe(41.2);
    expect(AIR_QUALITY_MAX_STATION_RADIUS_METERS).toBe(15_000);
  });

  it('validates MunicipalSecurityDataSchema for municipality and provincial_rural_remainder', () => {
    const madrid = {
      municipalityCode: '28079',
      municipalityName: 'Madrid',
      provinceCode: '28',
      provinceName: 'Madrid',
      granularity: 'municipality',
      populationRef: 3416771,
      periodLabel: '2026-Q2 (Jan-Jun)',
      sourceDate: '2026-09-01',
      totalOffensesPer1000Hab: 31.4,
      conventionalOffensesPer1000Hab: 24.8,
      homeBurglariesPer1000Hab: 0.72,
      yoyChangePct: -1.8,
      historicalSeries: [
        { period: '2024', totalOffensesPer1000Hab: 63.1 },
        { period: '2025', totalOffensesPer1000Hab: 61.9 },
      ],
      autonomousCommunityName: 'Comunidad de Madrid',
      autonomousCommunityRatePer1000Hab: 29.2,
      nationalRatePer1000Hab: 25.6,
      informativeOnly: true as const,
    };
    expect(Value.Check(MunicipalSecurityDataSchema, madrid)).toBe(true);

    const ruralRemainder = {
      ...madrid,
      municipalityCode: '42001',
      municipalityName: 'Almazán',
      provinceCode: '42',
      provinceName: 'Soria',
      granularity: 'provincial_rural_remainder',
    };
    expect(Value.Check(MunicipalSecurityDataSchema, ruralRemainder)).toBe(true);

    const nonInformative = { ...madrid, informativeOnly: false };
    expect(Value.Check(MunicipalSecurityDataSchema, nonInformative)).toBe(false);
  });

  it('validates UrbanPlanningDataSchema pilot metadata and nullable outOfOrdinanceStatus', () => {
    const base = {
      landClassification: 'URBAN_CONSOLIDATED',
      zoningCode: 'NZ-1',
      isProtectedLand: false,
      declaredRenovationsCount: 0,
      lastRenovationYear: null,
      isStressedHousingZone: false,
      pilotRegion: 'MADRID',
      rawClassificationLabel: 'Suelo Urbano Consolidado',
      ordinanceLabel: 'Norma Zonal 1. Protección del Patrimonio Histórico',
      outOfOrdinanceStatus: null,
      sourceDataset: 'SIGMA Ayuntamiento de Madrid (02_CLASIFICACION_SUELO)',
      sourceDate: '2026-11-01',
      municipalityOfficialNotice: true,
    };
    expect(Value.Check(UrbanPlanningDataSchema, base)).toBe(true);
    expect(
      Value.Check(UrbanPlanningDataSchema, { ...base, outOfOrdinanceStatus: 'OUT_OF_ORDINANCE' })
    ).toBe(true);
    expect(
      Value.Check(UrbanPlanningDataSchema, { ...base, outOfOrdinanceStatus: 'PARTIAL' })
    ).toBe(true);
  });

  it('validates extended AirQualityDataSchema with station_point and cams_grid_10km resolutions', () => {
    const station = {
      aqiIndex: 28,
      category: 'GOOD',
      stationName: 'Madrid - Plaza del Carmen',
      stationCode: '28079035',
      stationDistanceMeters: 840,
      resolution: 'station_point',
      sourceDate: '2026-11-24',
      maxRepresentativenessMeters: 15000,
      informativeOnly: false,
      no2MicrogramsM3: 24,
      pm25MicrogramsM3: 8,
      pm10MicrogramsM3: 14,
      o3MicrogramsM3: 48,
      so2MicrogramsM3: 3,
    };
    expect(Value.Check(AirQualityDataSchema, station)).toBe(true);
    expect(
      Value.Check(AirQualityDataSchema, {
        ...station,
        resolution: 'cams_grid_10km',
        informativeOnly: true,
      })
    ).toBe(true);
  });

  it('includes v1.7.0 open-data attributed columns for air quality and security', () => {
    const colNames = OPEN_DATA_DEFAULT_COLUMNS.map((c) => c.column);
    expect(colNames).toContain('air_quality_aqi');
    expect(colNames).toContain('security_offenses_per_1000');
  });
});
