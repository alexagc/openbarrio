import {
  LayerResult,
  MunicipalSecurityData,
  SECURITY_MUNICIPAL_COVERAGE_PCT,
  SecurityTimePoint,
  STALE_FRESH_DAYS,
  STALE_MAX_DAYS,
  computeStaleAgeDays,
  layerOk,
  layerOutOfCoverage,
  layerStale,
  layerUnavailable,
} from '@openbarrio/core';
import type { D1Database } from '../types/env.js';
import type { ISecurityProvider } from './types.js';

export const SECURITY_SOURCE_NAME = 'Ministerio del Interior — SEC Criminalidad';

interface MunicipalSecuritySqlRow {
  municipality_code: string;
  municipality_name: string;
  province_code: string;
  province_name: string;
  ccaa_name: string;
  population_ref: number;
  period_label: string;
  source_date: string;
  total_offenses_per_1000: number;
  conventional_per_1000: number;
  home_burglaries_per_1000: number;
  yoy_change_pct: number;
  ccaa_rate_per_1000: number;
  national_rate_per_1000: number;
  series_json: string;
}

interface ProvincialRuralSqlRow {
  province_code: string;
  province_name: string;
  ccaa_name: string;
  population_ref: number;
  period_label: string;
  source_date: string;
  total_offenses_per_1000: number;
  conventional_per_1000: number;
  home_burglaries_per_1000: number;
  yoy_change_pct: number;
  ccaa_rate_per_1000: number;
  national_rate_per_1000: number;
  series_json: string;
}

function parseSeries(raw: string | null | undefined): SecurityTimePoint[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SecurityTimePoint[]) : [];
  } catch {
    return [];
  }
}

function mapMunicipalRow(row: MunicipalSecuritySqlRow): MunicipalSecurityData {
  return {
    municipalityCode: row.municipality_code,
    municipalityName: row.municipality_name,
    provinceCode: row.province_code,
    provinceName: row.province_name,
    granularity: 'municipality',
    populationRef: Number(row.population_ref),
    periodLabel: row.period_label,
    sourceDate: row.source_date,
    totalOffensesPer1000Hab: Number(row.total_offenses_per_1000),
    conventionalOffensesPer1000Hab: Number(row.conventional_per_1000),
    homeBurglariesPer1000Hab: Number(row.home_burglaries_per_1000),
    yoyChangePct: Number(row.yoy_change_pct),
    historicalSeries: parseSeries(row.series_json),
    autonomousCommunityName: row.ccaa_name,
    autonomousCommunityRatePer1000Hab: Number(row.ccaa_rate_per_1000),
    nationalRatePer1000Hab: Number(row.national_rate_per_1000),
    informativeOnly: true,
  };
}

function mapProvincialRuralRow(
  row: ProvincialRuralSqlRow,
  municipalityCode?: string
): MunicipalSecurityData {
  return {
    municipalityCode: municipalityCode || `${row.province_code}000`,
    municipalityName: `${row.province_name} (<=20k hab.)`,
    provinceCode: row.province_code,
    provinceName: row.province_name,
    granularity: 'provincial_rural_remainder',
    populationRef: Number(row.population_ref),
    periodLabel: row.period_label,
    sourceDate: row.source_date,
    totalOffensesPer1000Hab: Number(row.total_offenses_per_1000),
    conventionalOffensesPer1000Hab: Number(row.conventional_per_1000),
    homeBurglariesPer1000Hab: Number(row.home_burglaries_per_1000),
    yoyChangePct: Number(row.yoy_change_pct),
    historicalSeries: parseSeries(row.series_json),
    autonomousCommunityName: row.ccaa_name,
    autonomousCommunityRatePer1000Hab: Number(row.ccaa_rate_per_1000),
    nationalRatePer1000Hab: Number(row.national_rate_per_1000),
    informativeOnly: true,
  };
}

export class D1SecurityProvider implements ISecurityProvider {
  private db?: D1Database;
  private readonly now: () => Date;

  constructor(options?: { db?: D1Database; now?: () => Date }) {
    this.db = options?.db;
    this.now = options?.now ?? (() => new Date());
  }

  setDatabase(db: D1Database): void {
    this.db = db;
  }

  async getSecurityData(
    municipalityCode?: string,
    provinceCode?: string
  ): Promise<LayerResult<MunicipalSecurityData>> {
    const cleanMuni = municipalityCode?.trim();
    const cleanProv = provinceCode?.trim() || (cleanMuni && cleanMuni.length >= 2 ? cleanMuni.slice(0, 2) : undefined);

    if (!cleanMuni && !cleanProv) {
      return layerOutOfCoverage(SECURITY_SOURCE_NAME, {
        reason: 'no_coverage',
        coveragePct: SECURITY_MUNICIPAL_COVERAGE_PCT,
      });
    }

    if (!this.db) {
      return layerUnavailable(SECURITY_SOURCE_NAME, 'upstream_error');
    }

    try {
      if (cleanMuni && cleanMuni.length === 5) {
        const muniRow = await this.db
          .prepare(
            `SELECT municipality_code, municipality_name, province_code, province_name, ccaa_name,
                    population_ref, period_label, source_date, total_offenses_per_1000,
                    conventional_per_1000, home_burglaries_per_1000, yoy_change_pct,
                    ccaa_rate_per_1000, national_rate_per_1000, series_json
             FROM municipal_security_stats
             WHERE municipality_code = ?
             LIMIT 1`
          )
          .bind(cleanMuni)
          .first<MunicipalSecuritySqlRow>();

        if (muniRow) {
          const mapped = mapMunicipalRow(muniRow);
          const ageDays = computeStaleAgeDays(mapped.sourceDate, this.now());
          if (ageDays > STALE_MAX_DAYS) {
            return layerUnavailable(SECURITY_SOURCE_NAME, 'upstream_error', {
              sourceDate: mapped.sourceDate,
              verifiedAt: mapped.sourceDate,
            });
          }
          if (ageDays > STALE_FRESH_DAYS) {
            return layerStale(SECURITY_SOURCE_NAME, mapped, {
              sourceDate: mapped.sourceDate,
              verifiedAt: mapped.sourceDate,
              staleDays: ageDays,
              coveragePct: SECURITY_MUNICIPAL_COVERAGE_PCT,
              granularity: 'municipality',
            });
          }
          return layerOk(SECURITY_SOURCE_NAME, mapped, {
            sourceDate: mapped.sourceDate,
            verifiedAt: mapped.sourceDate,
            coveragePct: SECURITY_MUNICIPAL_COVERAGE_PCT,
            granularity: 'municipality',
          });
        }
      }

      if (cleanProv) {
        const ruralRow = await this.db
          .prepare(
            `SELECT province_code, province_name, ccaa_name, population_ref, period_label, source_date,
                    total_offenses_per_1000, conventional_per_1000, home_burglaries_per_1000,
                    yoy_change_pct, ccaa_rate_per_1000, national_rate_per_1000, series_json
             FROM provincial_rural_security_stats
             WHERE province_code = ?
             LIMIT 1`
          )
          .bind(cleanProv)
          .first<ProvincialRuralSqlRow>();

        if (ruralRow) {
          const ruralData = mapProvincialRuralRow(ruralRow, cleanMuni);
          return layerOutOfCoverage(SECURITY_SOURCE_NAME, {
            reason: 'no_coverage',
            coveragePct: SECURITY_MUNICIPAL_COVERAGE_PCT,
            granularity: 'provincial_rural_remainder',
            sourceDate: ruralData.sourceDate,
            verifiedAt: ruralData.sourceDate,
            data: ruralData,
          });
        }
      }

      return layerOutOfCoverage(SECURITY_SOURCE_NAME, {
        reason: 'no_coverage',
        coveragePct: SECURITY_MUNICIPAL_COVERAGE_PCT,
      });
    } catch (err) {
      console.warn('[D1SecurityProvider] Query failed:', (err as Error)?.message);
      return layerUnavailable(SECURITY_SOURCE_NAME, 'upstream_error');
    }
  }
}

const MOCK_MUNICIPAL_SECURITY: Record<string, MunicipalSecurityData> = {
  '28079': {
    municipalityCode: '28079',
    municipalityName: 'Madrid',
    provinceCode: '28',
    provinceName: 'Madrid',
    granularity: 'municipality',
    populationRef: 3416771,
    periodLabel: '2026-Q2 (Jan-Jun)',
    sourceDate: '2026-11-01',
    totalOffensesPer1000Hab: 31.4,
    conventionalOffensesPer1000Hab: 24.8,
    homeBurglariesPer1000Hab: 0.72,
    yoyChangePct: -1.8,
    historicalSeries: [
      { period: '2024', totalOffensesPer1000Hab: 63.1 },
      { period: '2025', totalOffensesPer1000Hab: 61.9 },
      { period: '2026-Q2', totalOffensesPer1000Hab: 31.4 },
    ],
    autonomousCommunityName: 'Comunidad de Madrid',
    autonomousCommunityRatePer1000Hab: 29.2,
    nationalRatePer1000Hab: 25.6,
    informativeOnly: true,
  },
  '08019': {
    municipalityCode: '08019',
    municipalityName: 'Barcelona',
    provinceCode: '08',
    provinceName: 'Barcelona',
    granularity: 'municipality',
    populationRef: 1702547,
    periodLabel: '2026-Q2 (Jan-Jun)',
    sourceDate: '2026-11-01',
    totalOffensesPer1000Hab: 44.2,
    conventionalOffensesPer1000Hab: 37.6,
    homeBurglariesPer1000Hab: 1.05,
    yoyChangePct: -3.1,
    historicalSeries: [
      { period: '2024', totalOffensesPer1000Hab: 90.4 },
      { period: '2025', totalOffensesPer1000Hab: 87.2 },
      { period: '2026-Q2', totalOffensesPer1000Hab: 44.2 },
    ],
    autonomousCommunityName: 'Cataluña',
    autonomousCommunityRatePer1000Hab: 32.1,
    nationalRatePer1000Hab: 25.6,
    informativeOnly: true,
  },
  '46250': {
    municipalityCode: '46250',
    municipalityName: 'València',
    provinceCode: '46',
    provinceName: 'Valencia',
    granularity: 'municipality',
    populationRef: 825948,
    periodLabel: '2026-Q2 (Jan-Jun)',
    sourceDate: '2026-11-01',
    totalOffensesPer1000Hab: 30.8,
    conventionalOffensesPer1000Hab: 24.5,
    homeBurglariesPer1000Hab: 0.81,
    yoyChangePct: 0.9,
    historicalSeries: [
      { period: '2024', totalOffensesPer1000Hab: 60.2 },
      { period: '2025', totalOffensesPer1000Hab: 61.0 },
      { period: '2026-Q2', totalOffensesPer1000Hab: 30.8 },
    ],
    autonomousCommunityName: 'Comunitat Valenciana',
    autonomousCommunityRatePer1000Hab: 26.4,
    nationalRatePer1000Hab: 25.6,
    informativeOnly: true,
  },
  '48020': {
    municipalityCode: '48020',
    municipalityName: 'Bilbao',
    provinceCode: '48',
    provinceName: 'Bizkaia',
    granularity: 'municipality',
    populationRef: 348089,
    periodLabel: '2026-Q2 (Jan-Jun)',
    sourceDate: '2026-11-01',
    totalOffensesPer1000Hab: 27.6,
    conventionalOffensesPer1000Hab: 21.8,
    homeBurglariesPer1000Hab: 0.65,
    yoyChangePct: -2.0,
    historicalSeries: [
      { period: '2024', totalOffensesPer1000Hab: 56.4 },
      { period: '2025', totalOffensesPer1000Hab: 55.2 },
      { period: '2026-Q2', totalOffensesPer1000Hab: 27.6 },
    ],
    autonomousCommunityName: 'País Vasco',
    autonomousCommunityRatePer1000Hab: 22.9,
    nationalRatePer1000Hab: 25.6,
    informativeOnly: true,
  },
};

const MOCK_PROVINCIAL_RURAL: Record<string, MunicipalSecurityData> = {
  '42': {
    municipalityCode: '42001',
    municipalityName: 'Soria (<=20k hab.)',
    provinceCode: '42',
    provinceName: 'Soria',
    granularity: 'provincial_rural_remainder',
    populationRef: 48000,
    periodLabel: '2026-Q2 (Jan-Jun)',
    sourceDate: '2026-11-01',
    totalOffensesPer1000Hab: 13.8,
    conventionalOffensesPer1000Hab: 9.6,
    homeBurglariesPer1000Hab: 0.32,
    yoyChangePct: -1.4,
    historicalSeries: [
      { period: '2024', totalOffensesPer1000Hab: 28.1 },
      { period: '2025', totalOffensesPer1000Hab: 27.6 },
      { period: '2026-Q2', totalOffensesPer1000Hab: 13.8 },
    ],
    autonomousCommunityName: 'Castilla y León',
    autonomousCommunityRatePer1000Hab: 18.2,
    nationalRatePer1000Hab: 25.6,
    informativeOnly: true,
  },
  '28': {
    municipalityCode: '28000',
    municipalityName: 'Madrid (<=20k hab.)',
    provinceCode: '28',
    provinceName: 'Madrid',
    granularity: 'provincial_rural_remainder',
    populationRef: 460000,
    periodLabel: '2026-Q2 (Jan-Jun)',
    sourceDate: '2026-11-01',
    totalOffensesPer1000Hab: 16.4,
    conventionalOffensesPer1000Hab: 12.1,
    homeBurglariesPer1000Hab: 0.48,
    yoyChangePct: -0.9,
    historicalSeries: [
      { period: '2024', totalOffensesPer1000Hab: 33.0 },
      { period: '2025', totalOffensesPer1000Hab: 32.6 },
      { period: '2026-Q2', totalOffensesPer1000Hab: 16.4 },
    ],
    autonomousCommunityName: 'Comunidad de Madrid',
    autonomousCommunityRatePer1000Hab: 29.2,
    nationalRatePer1000Hab: 25.6,
    informativeOnly: true,
  },
};

export class MockSecurityProvider implements ISecurityProvider {
  private readonly overrides = new Map<string, LayerResult<MunicipalSecurityData>>();

  setOverride(key: string, result: MunicipalSecurityData | LayerResult<MunicipalSecurityData>): void {
    this.overrides.set(
      key,
      'status' in result
        ? result
        : layerOk(SECURITY_SOURCE_NAME, result, {
            coveragePct: SECURITY_MUNICIPAL_COVERAGE_PCT,
            granularity: result.granularity,
            sourceDate: result.sourceDate,
          })
    );
  }

  async getSecurityData(
    municipalityCode?: string,
    provinceCode?: string
  ): Promise<LayerResult<MunicipalSecurityData>> {
    const cleanMuni = municipalityCode?.trim();
    if (cleanMuni && this.overrides.has(cleanMuni)) {
      return this.overrides.get(cleanMuni)!;
    }
    if (cleanMuni && MOCK_MUNICIPAL_SECURITY[cleanMuni]) {
      const data = MOCK_MUNICIPAL_SECURITY[cleanMuni];
      return layerOk(SECURITY_SOURCE_NAME, data, {
        coveragePct: SECURITY_MUNICIPAL_COVERAGE_PCT,
        granularity: 'municipality',
        sourceDate: data.sourceDate,
        verifiedAt: data.sourceDate,
      });
    }

    const cleanProv = provinceCode?.trim() || (cleanMuni && cleanMuni.length >= 2 ? cleanMuni.slice(0, 2) : undefined);
    if (cleanProv && MOCK_PROVINCIAL_RURAL[cleanProv]) {
      const rural = {
        ...MOCK_PROVINCIAL_RURAL[cleanProv],
        ...(cleanMuni ? { municipalityCode: cleanMuni } : {}),
      };
      return layerOutOfCoverage(SECURITY_SOURCE_NAME, {
        reason: 'no_coverage',
        coveragePct: SECURITY_MUNICIPAL_COVERAGE_PCT,
        granularity: 'provincial_rural_remainder',
        sourceDate: rural.sourceDate,
        verifiedAt: rural.sourceDate,
        data: rural,
      });
    }

    return layerOutOfCoverage(SECURITY_SOURCE_NAME, {
      reason: 'no_coverage',
      coveragePct: SECURITY_MUNICIPAL_COVERAGE_PCT,
    });
  }
}
