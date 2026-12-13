import {
  MunicipalObservatoryRecord,
  OBSERVATORY_K_ANONYMITY_THRESHOLD,
  applyObservatoryKAnonymity,
} from '@openbarrio/core';
import type { IObservatoryProvider } from './types.js';

const MOCK_OBSERVATORY_SEED: Array<{
  code: string;
  name: string;
  provCode: string;
  provName: string;
  ccaa: string;
  iteTotal: number;
  iteOverdue: number;
  itePreventive: number;
  iteCoverage: number;
  iteSource: string;
  iteDate: string;
  subTotal: number;
  subSignals: number;
  subCoverage: number;
  subSource: string;
  subDate: string;
  stressed: boolean;
  serpaviMedian: number | null;
  serpaviDate: string;
  lat: number;
  lon: number;
}> = [
  {
    code: '28079',
    name: 'Madrid',
    provCode: '28',
    provName: 'Madrid',
    ccaa: 'Comunidad de Madrid',
    iteTotal: 4250,
    iteOverdue: 612,
    itePreventive: 1480,
    iteCoverage: 100,
    iteSource: 'Ayuntamiento de Madrid (Censo ITE)',
    iteDate: '2026-10-01',
    subTotal: 0,
    subSignals: 0,
    subCoverage: 0,
    subSource: 'Pending official municipal census',
    subDate: '2026-12-13',
    stressed: false,
    serpaviMedian: 14.8,
    serpaviDate: '2026-10-01',
    lat: 40.4168,
    lon: -3.7038,
  },
  {
    code: '08019',
    name: 'Barcelona',
    provCode: '08',
    provName: 'Barcelona',
    ccaa: 'Cataluña',
    iteTotal: 3890,
    iteOverdue: 544,
    itePreventive: 1320,
    iteCoverage: 100,
    iteSource: 'Generalitat / ITE Barcelona',
    iteDate: '2026-10-01',
    subTotal: 0,
    subSignals: 0,
    subCoverage: 0,
    subSource: 'Pending official municipal census',
    subDate: '2026-12-13',
    stressed: true,
    serpaviMedian: 15.2,
    serpaviDate: '2026-10-01',
    lat: 41.3851,
    lon: 2.1734,
  },
  {
    code: '48020',
    name: 'Bilbao',
    provCode: '48',
    provName: 'Bizkaia',
    ccaa: 'País Vasco',
    iteTotal: 1120,
    iteOverdue: 168,
    itePreventive: 390,
    iteCoverage: 100,
    iteSource: 'Eusko Jaurlaritza (Euskoregite ITE)',
    iteDate: '2026-10-01',
    subTotal: 0,
    subSignals: 0,
    subCoverage: 0,
    subSource: 'Pending official municipal census',
    subDate: '2026-12-13',
    stressed: true,
    serpaviMedian: 11.4,
    serpaviDate: '2026-10-01',
    lat: 43.263,
    lon: -2.935,
  },
  {
    code: '46250',
    name: 'València',
    provCode: '46',
    provName: 'Valencia',
    ccaa: 'Comunitat Valenciana',
    iteTotal: 980,
    iteOverdue: 147,
    itePreventive: 310,
    iteCoverage: 100,
    iteSource: 'GVA / IEE.CV Valencia',
    iteDate: '2026-10-01',
    subTotal: 0,
    subSignals: 0,
    subCoverage: 0,
    subSource: 'Pending official municipal census',
    subDate: '2026-12-13',
    stressed: false,
    serpaviMedian: 10.5,
    serpaviDate: '2026-10-01',
    lat: 39.4699,
    lon: -0.3763,
  },
  {
    code: '41091',
    name: 'Sevilla',
    provCode: '41',
    provName: 'Sevilla',
    ccaa: 'Andalucía',
    iteTotal: 0,
    iteOverdue: 0,
    itePreventive: 0,
    iteCoverage: 0,
    iteSource: 'Pending municipal ITE/IEE open registry',
    iteDate: '2026-12-13',
    subTotal: 0,
    subSignals: 0,
    subCoverage: 0,
    subSource: 'Pending official municipal census',
    subDate: '2026-12-13',
    stressed: false,
    serpaviMedian: 9.8,
    serpaviDate: '2026-10-01',
    lat: 37.3891,
    lon: -5.9845,
  },
  {
    code: '20069',
    name: 'Donostia / San Sebastián',
    provCode: '20',
    provName: 'Gipuzkoa',
    ccaa: 'País Vasco',
    iteTotal: 740,
    iteOverdue: 82,
    itePreventive: 225,
    iteCoverage: 100,
    iteSource: 'Eusko Jaurlaritza (Euskoregite ITE)',
    iteDate: '2026-10-01',
    subTotal: 0,
    subSignals: 0,
    subCoverage: 0,
    subSource: 'Pending official municipal census',
    subDate: '2026-12-13',
    stressed: true,
    serpaviMedian: 14.1,
    serpaviDate: '2026-10-01',
    lat: 43.3183,
    lon: -1.9812,
  },
  {
    code: '08001',
    name: 'Abrera',
    provCode: '08',
    provName: 'Barcelona',
    ccaa: 'Cataluña',
    iteTotal: 3, // Intentionally < kAnonymity threshold (5) to test privacy suppression
    iteOverdue: 2,
    itePreventive: 1,
    iteCoverage: 100,
    iteSource: 'Generalitat / ITE Catalunya',
    iteDate: '2026-10-01',
    subTotal: 0,
    subSignals: 0,
    subCoverage: 0,
    subSource: 'Pending official municipal census',
    subDate: '2026-12-13',
    stressed: true,
    serpaviMedian: 9.9,
    serpaviDate: '2026-10-01',
    lat: 41.5186,
    lon: 1.9011,
  },
];

function toRecord(row: (typeof MOCK_OBSERVATORY_SEED)[number]): MunicipalObservatoryRecord {
  const overdueRes = applyObservatoryKAnonymity(row.iteOverdue, row.iteTotal, OBSERVATORY_K_ANONYMITY_THRESHOLD);
  const preventiveRes = applyObservatoryKAnonymity(
    row.itePreventive,
    row.iteTotal,
    OBSERVATORY_K_ANONYMITY_THRESHOLD
  );
  const substandardRes = applyObservatoryKAnonymity(
    row.subSignals,
    row.subTotal,
    OBSERVATORY_K_ANONYMITY_THRESHOLD
  );

  return {
    municipalityCode: row.code,
    municipalityName: row.name,
    provinceCode: row.provCode,
    provinceName: row.provName,
    autonomousCommunity: row.ccaa,
    iteOverdueOrUnfavorable: {
      status: overdueRes.status,
      value: overdueRes.value,
      sampleCount: overdueRes.sampleCount,
      coveragePct: row.iteCoverage,
      sourceName: row.iteSource,
      sourceDate: row.iteDate,
    },
    itePreventiveAgeAlert: {
      status: preventiveRes.status,
      value: preventiveRes.value,
      sampleCount: preventiveRes.sampleCount,
      coveragePct: row.iteCoverage,
      sourceName: row.iteSource,
      sourceDate: row.iteDate,
    },
    substandardHousingSignals: {
      status: substandardRes.status,
      value: substandardRes.value,
      sampleCount: substandardRes.sampleCount,
      coveragePct: row.subCoverage,
      sourceName: row.subSource,
      sourceDate: row.subDate,
    },
    isStressedMarket: row.stressed,
    serpaviMedianEurM2: row.serpaviMedian,
    serpaviSourceDate: row.serpaviDate,
    stressedZoneCoveragePct: 100,
    coordinates: { lat: row.lat, lon: row.lon },
    updatedAt: '2026-12-13T00:00:00.000Z',
  };
}

export class MockObservatoryProvider implements IObservatoryProvider {
  private readonly records: MunicipalObservatoryRecord[] = MOCK_OBSERVATORY_SEED.map(toRecord);

  async listMunicipalities(params: {
    q?: string;
    province?: string;
    stressedOnly?: boolean;
    page?: number;
    limit?: number;
  } = {}): Promise<{ items: MunicipalObservatoryRecord[]; total: number; page: number; limit: number }> {
    let filtered = this.records;

    if (params.q && params.q.trim()) {
      const needle = params.q.trim().toLowerCase();
      filtered = filtered.filter(
        (r) =>
          r.municipalityName.toLowerCase().includes(needle) ||
          r.municipalityCode.includes(needle) ||
          r.provinceName.toLowerCase().includes(needle)
      );
    }

    if (params.province && params.province.trim()) {
      const provNeedle = params.province.trim().toLowerCase();
      filtered = filtered.filter(
        (r) => r.provinceCode === provNeedle || r.provinceName.toLowerCase().includes(provNeedle)
      );
    }

    if (params.stressedOnly) {
      filtered = filtered.filter((r) => r.isStressedMarket);
    }

    const page = Math.max(1, params.page ?? 1);
    const limit = Math.min(100, Math.max(1, params.limit ?? 20));
    const offset = (page - 1) * limit;

    return {
      items: filtered.slice(offset, offset + limit),
      total: filtered.length,
      page,
      limit,
    };
  }

  async getByMunicipalityCode(code: string): Promise<MunicipalObservatoryRecord | null> {
    const clean = code.trim();
    return this.records.find((r) => r.municipalityCode === clean) ?? null;
  }

  async exportAll(params: { q?: string; province?: string; stressedOnly?: boolean } = {}): Promise<MunicipalObservatoryRecord[]> {
    const result = await this.listMunicipalities({ ...params, page: 1, limit: 100 });
    return result.items;
  }
}
