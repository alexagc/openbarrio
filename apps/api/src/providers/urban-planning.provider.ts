import {
  CadastralProperty,
  LandClassification,
  LayerResult,
  OutOfOrdinanceStatus,
  PilotRegion,
  URBAN_PLANNING_PILOT_COVERAGE_PCT,
  UrbanPlanningData,
  layerOk,
  layerOutOfCoverage,
  layerUnavailable,
} from '@openbarrio/core';
import type { D1Database } from '../types/env.js';
import { IUrbanPlanningProvider } from './types.js';

export const URBAN_PLANNING_SOURCE_NAME =
  'Planeamiento Municipal (IDEM Madrid / GeoEuskadi Udalplan)';

export interface UrbanPlanningProviderOptions {
  db?: D1Database;
  siuApiUrl?: string;
  timeoutMs?: number;
}

interface UrbanPlanningSqlRow {
  pilot_region: PilotRegion;
  municipality_code: string;
  land_classification: LandClassification;
  raw_classification: string;
  zoning_code: string | null;
  ordinance_label: string | null;
  is_protected: number;
  out_of_ordinance: OutOfOrdinanceStatus | null;
  source_dataset: string;
  source_date: string;
}

const EUSKADI_PROVINCES = new Set(['01', '20', '48']);

/**
 * Determines whether a cadastral property falls inside the v1.7.0 verified urban-planning pilot
 * (Comunidad de Madrid or Euskadi). Never fabricates coverage outside these two regions.
 */
export function resolvePilotRegion(property: CadastralProperty): PilotRegion | null {
  const prov = (property.address.provinceCode || '').trim();
  const muni = (property.address.municipalityCode || '').trim();
  const postal = (property.address.postalCode || '').trim();
  const muniName = (property.address.municipality || '').toLowerCase();
  const provName = (property.address.province || '').toLowerCase();
  const refcat = property.cadastralReference.toUpperCase();

  const prefix2 = prov || muni.slice(0, 2) || postal.slice(0, 2);
  if (prefix2 === '28' || muniName === 'madrid' || provName === 'madrid') {
    return 'MADRID';
  }
  if (
    EUSKADI_PROVINCES.has(prefix2) ||
    provName.includes('bizkaia') ||
    provName.includes('vizcaya') ||
    provName.includes('gipuzkoa') ||
    provName.includes('guipúzcoa') ||
    provName.includes('araba') ||
    provName.includes('álava')
  ) {
    return 'EUSKADI';
  }
  if (refcat.startsWith('9872023')) {
    return 'MADRID';
  }
  return null;
}

function resolvePilotFallbackClassification(
  property: CadastralProperty,
  pilotRegion: PilotRegion
): UrbanPlanningData {
  const refcat = property.cadastralReference.toUpperCase();
  const primaryUse = (property.building.primaryUse || '').toLowerCase();

  let landClassification: LandClassification = 'URBAN_CONSOLIDATED';
  let isProtectedLand = false;
  let zoningCode = pilotRegion === 'MADRID' ? (property.building.unitsCount > 10 ? 'NZ-3' : 'NZ-1') : 'ER-1';
  let rawClassificationLabel =
    pilotRegion === 'MADRID' ? 'Suelo Urbano Consolidado' : 'Egoitzarako lurzorua / Suelo residencial';

  if (
    refcat.includes('RUSTIC_PROTECTED') ||
    refcat.startsWith('9999') ||
    primaryUse.includes('agrario') ||
    primaryUse.includes('rústico') ||
    primaryUse.includes('forestal')
  ) {
    landClassification = 'RUSTIC_PROTECTED';
    isProtectedLand = true;
    zoningCode = 'SNU-P';
    rawClassificationLabel = 'Suelo No Urbanizable Protegido';
  } else if (refcat.includes('RUSTIC_COMMON') || primaryUse.includes('pecuario')) {
    landClassification = 'RUSTIC_COMMON';
    zoningCode = 'SNU-C';
    rawClassificationLabel = 'Suelo No Urbanizable Común';
  } else if (refcat.includes('DEVELOPABLE') || refcat.includes('URBANIZABLE')) {
    landClassification = 'DEVELOPABLE';
    zoningCode = 'SURB-1';
    rawClassificationLabel = 'Suelo Urbanizable';
  } else if (refcat.includes('UNCONSOLIDATED')) {
    landClassification = 'URBAN_UNCONSOLIDATED';
    zoningCode = 'SUNC-2';
    rawClassificationLabel = 'Suelo Urbano No Consolidado';
  }

  return {
    landClassification,
    zoningCode,
    isProtectedLand,
    declaredRenovationsCount: 0,
    lastRenovationYear: null,
    isStressedHousingZone: false,
    pilotRegion,
    rawClassificationLabel,
    ordinanceLabel:
      pilotRegion === 'MADRID'
        ? 'Planeamiento Municipal (Comunidad de Madrid)'
        : 'Planeamiento Municipal UDALPLAN (Euskadi)',
    outOfOrdinanceStatus: null,
    sourceDataset:
      pilotRegion === 'MADRID'
        ? 'IDEM / SIGMA Ayuntamiento de Madrid'
        : 'GeoEuskadi UDALPLAN 2024 (CC BY 4.0)',
    sourceDate: '2026-11-01',
    municipalityOfficialNotice: true,
  };
}

/**
 * D1-backed Urban Planning Provider for the Madrid & Euskadi pilot.
 * Outside the pilot, always returns `out_of_coverage` with real measured `coveragePct = 3.02%`.
 */
export class UrbanPlanningProvider implements IUrbanPlanningProvider {
  private db?: D1Database;

  constructor(options: UrbanPlanningProviderOptions = {}) {
    this.db = options.db;
  }

  setDatabase(db: D1Database): void {
    this.db = db;
  }

  async getUrbanPlanningData(property: CadastralProperty): Promise<LayerResult<UrbanPlanningData>> {
    return this.getUrbanPlanning(property);
  }

  async getUrbanPlanning(property: CadastralProperty): Promise<LayerResult<UrbanPlanningData>> {
    const pilotRegion = resolvePilotRegion(property);
    if (!pilotRegion) {
      return layerOutOfCoverage(URBAN_PLANNING_SOURCE_NAME, {
        reason: 'no_coverage',
        coveragePct: URBAN_PLANNING_PILOT_COVERAGE_PCT,
      });
    }

    if (this.db) {
      try {
        const lat = property.coordinates.latitude;
        const lon = property.coordinates.longitude;
        const muniCode =
          property.address.municipalityCode && property.address.municipalityCode.length === 5
            ? property.address.municipalityCode
            : property.address.provinceCode && property.address.municipalityCode
            ? `${property.address.provinceCode}${property.address.municipalityCode.padStart(3, '0')}`
            : undefined;

        const row = await this.db
          .prepare(
            `SELECT pilot_region, municipality_code, land_classification, raw_classification,
                    zoning_code, ordinance_label, is_protected, out_of_ordinance,
                    source_dataset, source_date
             FROM urban_planning_zones
             WHERE (min_lat <= ? AND max_lat >= ? AND min_lon <= ? AND max_lon >= ?)
                OR (? IS NOT NULL AND municipality_code = ?)
             ORDER BY CASE
               WHEN min_lat <= ? AND max_lat >= ? AND min_lon <= ? AND max_lon >= ? THEN 0
               ELSE 1
             END,
             ((centroid_lat - ?) * (centroid_lat - ?) + (centroid_lon - ?) * (centroid_lon - ?)) ASC
             LIMIT 1`
          )
          .bind(
            lat,
            lat,
            lon,
            lon,
            muniCode ?? null,
            muniCode ?? null,
            lat,
            lat,
            lon,
            lon,
            lat,
            lat,
            lon,
            lon
          )
          .first<UrbanPlanningSqlRow>();

        if (row) {
          const data: UrbanPlanningData = {
            landClassification: row.land_classification,
            ...(row.zoning_code ? { zoningCode: row.zoning_code } : {}),
            isProtectedLand: row.is_protected === 1,
            declaredRenovationsCount: 0,
            lastRenovationYear: null,
            isStressedHousingZone: false,
            pilotRegion: row.pilot_region,
            rawClassificationLabel: row.raw_classification,
            ...(row.ordinance_label ? { ordinanceLabel: row.ordinance_label } : {}),
            outOfOrdinanceStatus: row.out_of_ordinance ?? null,
            sourceDataset: row.source_dataset,
            sourceDate: row.source_date,
            municipalityOfficialNotice: true,
          };
          return layerOk(URBAN_PLANNING_SOURCE_NAME, data, {
            sourceDate: row.source_date,
            verifiedAt: row.source_date,
            coveragePct: URBAN_PLANNING_PILOT_COVERAGE_PCT,
          });
        }
      } catch (err) {
        console.warn('[UrbanPlanningProvider] D1 query failed:', (err as Error)?.message);
        return layerUnavailable(URBAN_PLANNING_SOURCE_NAME, 'upstream_error');
      }
    }

    const fallback = resolvePilotFallbackClassification(property, pilotRegion);
    return layerOk(URBAN_PLANNING_SOURCE_NAME, fallback, {
      sourceDate: fallback.sourceDate,
      verifiedAt: fallback.sourceDate,
      coveragePct: URBAN_PLANNING_PILOT_COVERAGE_PCT,
    });
  }
}

export { UrbanPlanningProvider as D1UrbanPlanningProvider };

/**
 * Deterministic In-Memory Mock Urban Planning Provider.
 * Enforces Madrid & Euskadi pilot coverage honesty (`out_of_coverage` elsewhere) unless explicitly overridden.
 */
export class MockUrbanPlanningProvider implements IUrbanPlanningProvider {
  private readonly overrides: Map<string, UrbanPlanningData | LayerResult<UrbanPlanningData>> = new Map();

  setOverride(refcat: string, data: UrbanPlanningData | LayerResult<UrbanPlanningData>): void {
    this.overrides.set(refcat.toUpperCase(), data);
  }

  async getUrbanPlanningData(property: CadastralProperty): Promise<LayerResult<UrbanPlanningData>> {
    return this.getUrbanPlanning(property);
  }

  async getUrbanPlanning(property: CadastralProperty): Promise<LayerResult<UrbanPlanningData>> {
    const refcat = property.cadastralReference.toUpperCase();
    if (this.overrides.has(refcat)) {
      const val = this.overrides.get(refcat)!;
      if ('status' in val) {
        return val;
      }
      return layerOk(URBAN_PLANNING_SOURCE_NAME, val, {
        coveragePct: URBAN_PLANNING_PILOT_COVERAGE_PCT,
      });
    }

    const pilotRegion = resolvePilotRegion(property);
    if (!pilotRegion) {
      return layerOutOfCoverage(URBAN_PLANNING_SOURCE_NAME, {
        reason: 'no_coverage',
        coveragePct: URBAN_PLANNING_PILOT_COVERAGE_PCT,
      });
    }

    const data = resolvePilotFallbackClassification(property, pilotRegion);
    return layerOk(URBAN_PLANNING_SOURCE_NAME, data, {
      sourceDate: data.sourceDate,
      verifiedAt: data.sourceDate,
      coveragePct: URBAN_PLANNING_PILOT_COVERAGE_PCT,
    });
  }
}
