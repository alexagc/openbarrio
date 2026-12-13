import { describe, it, expect } from 'vitest';
import { Value } from '@sinclair/typebox/value';
import {
  OBSERVATORY_K_ANONYMITY_THRESHOLD,
  MunicipalObservatoryRecordSchema,
  applyObservatoryKAnonymity,
  serializeObservatoryCsv,
  serializeObservatoryJson,
  serializeObservatoryGeoJson,
  type MunicipalObservatoryRecord,
} from '../src/types/observatory.js';

describe('Municipal Observatory Contracts & Privacy', () => {
  it('enforces k-anonymity threshold (n >= 5) on municipal counts', () => {
    expect(OBSERVATORY_K_ANONYMITY_THRESHOLD).toBe(5);

    expect(applyObservatoryKAnonymity(0, 0)).toEqual({
      status: 'out_of_coverage',
      value: null,
      sampleCount: null,
    });

    expect(applyObservatoryKAnonymity(2, 4)).toEqual({
      status: 'suppressed_for_privacy',
      value: null,
      sampleCount: null,
    });

    expect(applyObservatoryKAnonymity(3, 50)).toEqual({
      status: 'suppressed_for_privacy',
      value: null,
      sampleCount: null,
    });

    expect(applyObservatoryKAnonymity(0, 20)).toEqual({
      status: 'ok',
      value: 0,
      sampleCount: 20,
    });

    expect(applyObservatoryKAnonymity(10, 40)).toEqual({
      status: 'ok',
      value: 25,
      sampleCount: 40,
    });
  });

  it('serializes aggregate records safely in CSV, JSON, and GeoJSON without formula injection', () => {
    const sampleRecord: MunicipalObservatoryRecord = {
      municipalityCode: '08019',
      municipalityName: '=CMD|Barcelona',
      provinceCode: '08',
      provinceName: 'Barcelona',
      autonomousCommunity: 'Cataluña',
      iteOverdueOrUnfavorable: {
        status: 'ok',
        value: 14.2,
        sampleCount: 1200,
        coveragePct: 100,
        sourceName: 'Ajuntament de Barcelona / ITE',
        sourceDate: '2026-10-01',
      },
      itePreventiveAgeAlert: {
        status: 'ok',
        value: 31.5,
        sampleCount: 1200,
        coveragePct: 100,
        sourceName: 'Catastro OVC + RD-L 7/2015',
        sourceDate: '2026-10-01',
      },
      substandardHousingSignals: {
        status: 'out_of_coverage',
        value: null,
        sampleCount: null,
        coveragePct: 0,
        sourceName: 'Pending official municipal census',
        sourceDate: '2026-12-13',
      },
      isStressedMarket: true,
      serpaviMedianEurM2: 16.4,
      serpaviSourceDate: '2026-09-15',
      stressedZoneCoveragePct: 100,
      coordinates: { lat: 41.3851, lon: 2.1734 },
      updatedAt: '2026-12-13T00:00:00.000Z',
    };

    expect(Value.Check(MunicipalObservatoryRecordSchema, sampleRecord)).toBe(true);

    const csv = serializeObservatoryCsv([sampleRecord]);
    expect(csv).toContain("'=CMD|Barcelona");
    expect(csv).toContain('08019');
    expect(csv).toContain('out_of_coverage');

    const json = JSON.parse(serializeObservatoryJson([sampleRecord]));
    expect(json.aggregateOnly).toBe(true);
    expect(json.kAnonymityThreshold).toBe(5);
    expect(json.items).toHaveLength(1);

    const geojson = JSON.parse(serializeObservatoryGeoJson([sampleRecord]));
    expect(geojson.type).toBe('FeatureCollection');
    expect(geojson.features).toHaveLength(1);
    expect(geojson.features[0].geometry.coordinates).toEqual([2.1734, 41.3851]);
  });
});
