import {
  MunicipalObservatoryRecord,
  OBSERVATORY_K_ANONYMITY_THRESHOLD,
  applyObservatoryKAnonymity,
} from '@openbarrio/core';
import type { D1Database } from '../types/env.js';
import type { IObservatoryProvider } from './types.js';
import { MockObservatoryProvider } from './observatory.mock.js';

export interface ObservatoryProviderOptions {
  db?: D1Database;
}

function mapD1Row(row: Record<string, any>): MunicipalObservatoryRecord {
  const iteTotal = Number(row.ite_total_records ?? 0);
  const iteOverdue = Number(row.ite_overdue_or_unfavorable_count ?? 0);
  const itePreventive = Number(row.ite_preventive_age_alert_count ?? 0);
  const subTotal = Number(row.substandard_total_records ?? 0);
  const subSignals = Number(row.substandard_signal_count ?? 0);

  const overdueRes = applyObservatoryKAnonymity(iteOverdue, iteTotal, OBSERVATORY_K_ANONYMITY_THRESHOLD);
  const preventiveRes = applyObservatoryKAnonymity(itePreventive, iteTotal, OBSERVATORY_K_ANONYMITY_THRESHOLD);
  const substandardRes = applyObservatoryKAnonymity(subSignals, subTotal, OBSERVATORY_K_ANONYMITY_THRESHOLD);

  const lat = row.centroid_lat !== null && row.centroid_lat !== undefined ? Number(row.centroid_lat) : null;
  const lon = row.centroid_lon !== null && row.centroid_lon !== undefined ? Number(row.centroid_lon) : null;

  return {
    municipalityCode: String(row.municipality_code),
    municipalityName: String(row.municipality_name),
    provinceCode: String(row.province_code),
    provinceName: String(row.province_name),
    autonomousCommunity: String(row.autonomous_community),
    iteOverdueOrUnfavorable: {
      status: overdueRes.status,
      value: overdueRes.value,
      sampleCount: overdueRes.sampleCount,
      coveragePct: Number(row.ite_coverage_pct ?? 0),
      sourceName: String(row.ite_source_name ?? 'Municipal ITE/IEE Registry'),
      sourceDate: String(row.ite_source_date ?? '2026-12-13'),
    },
    itePreventiveAgeAlert: {
      status: preventiveRes.status,
      value: preventiveRes.value,
      sampleCount: preventiveRes.sampleCount,
      coveragePct: Number(row.ite_coverage_pct ?? 0),
      sourceName: String(row.ite_source_name ?? 'Catastro OVC + RD-L 7/2015'),
      sourceDate: String(row.ite_source_date ?? '2026-12-13'),
    },
    substandardHousingSignals: {
      status: substandardRes.status,
      value: substandardRes.value,
      sampleCount: substandardRes.sampleCount,
      coveragePct: Number(row.substandard_coverage_pct ?? 0),
      sourceName: String(row.substandard_source_name ?? 'Pending official municipal census'),
      sourceDate: String(row.substandard_source_date ?? '2026-12-13'),
    },
    isStressedMarket: Boolean(row.is_stressed_market),
    serpaviMedianEurM2:
      row.serpavi_median_eur_m2 !== null && row.serpavi_median_eur_m2 !== undefined
        ? Number(row.serpavi_median_eur_m2)
        : null,
    serpaviSourceDate: String(row.serpavi_source_date ?? '2026-10-01'),
    stressedZoneCoveragePct: Number(row.stressed_zone_coverage_pct ?? 100),
    ...(lat !== null && lon !== null && Number.isFinite(lat) && Number.isFinite(lon)
      ? { coordinates: { lat, lon } }
      : {}),
    updatedAt: String(row.updated_at ?? '2026-12-13T00:00:00.000Z'),
  };
}

/**
 * Queries strictly aggregated municipal indicators from official D1 tables
 * (`municipal_observatory_aggregates`). Never reads user query cache (`cadastral_cache`).
 */
export class D1ObservatoryProvider implements IObservatoryProvider {
  private db?: D1Database;
  private readonly fallback = new MockObservatoryProvider();

  constructor(options: ObservatoryProviderOptions = {}) {
    this.db = options.db;
  }

  setDatabase(db: D1Database): void {
    this.db = db;
  }

  private buildWhereClause(params: { q?: string; province?: string; stressedOnly?: boolean }): {
    sql: string;
    binds: unknown[];
  } {
    const clauses: string[] = [];
    const binds: unknown[] = [];

    if (params.q && params.q.trim()) {
      const like = `%${params.q.trim()}%`;
      clauses.push('(municipality_name LIKE ? OR municipality_code LIKE ? OR province_name LIKE ?)');
      binds.push(like, like, like);
    }

    if (params.province && params.province.trim()) {
      const prov = params.province.trim();
      clauses.push('(province_code = ? OR province_name LIKE ?)');
      binds.push(prov, `%${prov}%`);
    }

    if (params.stressedOnly) {
      clauses.push('is_stressed_market = 1');
    }

    return {
      sql: clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '',
      binds,
    };
  }

  async listMunicipalities(params: {
    q?: string;
    province?: string;
    stressedOnly?: boolean;
    page?: number;
    limit?: number;
  } = {}): Promise<{ items: MunicipalObservatoryRecord[]; total: number; page: number; limit: number }> {
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.min(100, Math.max(1, params.limit ?? 20));
    const offset = (page - 1) * limit;

    if (!this.db) {
      return this.fallback.listMunicipalities({ ...params, page, limit });
    }

    try {
      const { sql: whereSql, binds } = this.buildWhereClause(params);
      const countRow = await this.db
        .prepare(`SELECT COUNT(*) as total FROM municipal_observatory_aggregates ${whereSql}`)
        .bind(...binds)
        .first<{ total: number }>();

      const total = Number(countRow?.total ?? 0);
      if (total === 0 && !params.q && !params.province && !params.stressedOnly) {
        return this.fallback.listMunicipalities({ ...params, page, limit });
      }

      const rows = await this.db
        .prepare(
          `SELECT * FROM municipal_observatory_aggregates ${whereSql} ORDER BY municipality_name ASC LIMIT ? OFFSET ?`
        )
        .bind(...binds, limit, offset)
        .all<Record<string, any>>();

      return {
        items: (rows.results ?? []).map(mapD1Row),
        total,
        page,
        limit,
      };
    } catch {
      return this.fallback.listMunicipalities({ ...params, page, limit });
    }
  }

  async getByMunicipalityCode(code: string): Promise<MunicipalObservatoryRecord | null> {
    const clean = code.trim();
    if (!this.db) {
      return this.fallback.getByMunicipalityCode(clean);
    }

    try {
      const row = await this.db
        .prepare('SELECT * FROM municipal_observatory_aggregates WHERE municipality_code = ? LIMIT 1')
        .bind(clean)
        .first<Record<string, any>>();

      if (row) {
        return mapD1Row(row);
      }
      const anyRow = await this.db
        .prepare('SELECT 1 as ok FROM municipal_observatory_aggregates LIMIT 1')
        .first<{ ok: number }>();
      if (!anyRow) {
        return this.fallback.getByMunicipalityCode(clean);
      }
      return null;
    } catch {
      return this.fallback.getByMunicipalityCode(clean);
    }
  }

  async exportAll(params: { q?: string; province?: string; stressedOnly?: boolean } = {}): Promise<MunicipalObservatoryRecord[]> {
    if (!this.db) {
      return this.fallback.exportAll(params);
    }
    try {
      const { sql: whereSql, binds } = this.buildWhereClause(params);
      const rows = await this.db
        .prepare(`SELECT * FROM municipal_observatory_aggregates ${whereSql} ORDER BY municipality_name ASC LIMIT 500`)
        .bind(...binds)
        .all<Record<string, any>>();
      if ((rows.results ?? []).length === 0 && !params.q && !params.province && !params.stressedOnly) {
        return this.fallback.exportAll(params);
      }
      return (rows.results ?? []).map(mapD1Row);
    } catch {
      return this.fallback.exportAll(params);
    }
  }
}
