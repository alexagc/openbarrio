import {
  CadastralProperty,
  CadastralCoordinates,
  CadastralUnitsResponse,
  CadastralGeometry,
  CensusTractIncome,
  EnvironmentalData,
  NoiseData,
  FloodRiskData,
  RentalBenchmark,
  CivicConnectivityData,
  TransitAccessibility,
  BroadbandCoverage,
  UrbanPlanningData,
  MunicipalSecurityData,
  AirQualityData,
  EnergyPerformanceCertificate,
  NeighborhoodTrends,
  BuildingSurroundingsDTO,
  RadonEvaluationDTO,
  VutEvaluationDTO,
  MunicipalitySummaryDTO,
  MunicipalityDetailDTO,
  MunicipalObservatoryRecord,
  CopilotLanguage,
  DossierFact,
  LayerResult,
} from '@openbarrio/core';
import type { CloudflareEnv } from '../types/env.js';

export interface ICatastroProvider {
  /**
   * Look up cadastral property and reference by geographic coordinates (WGS84).
   */
  getByCoordinates(latitude: number, longitude: number): Promise<CadastralProperty>;

  /**
   * Optional status-aware coordinate lookup carrying stale snapshot metadata when upstream fails.
   */
  getByCoordinatesWithStatus?(
    latitude: number,
    longitude: number
  ): Promise<LayerResult<CadastralProperty>>;

  /**
   * Look up cadastral property details by 14- or 20-character cadastral reference (RC).
   */
  getByCadastralReference(
    refcat: string,
    fallbackCoords?: CadastralCoordinates,
    preferredPortal?: string
  ): Promise<CadastralProperty>;

  /**
   * Optional status-aware reference lookup carrying stale snapshot metadata when upstream fails.
   */
  getByCadastralReferenceWithStatus?(
    refcat: string,
    fallbackCoords?: CadastralCoordinates,
    preferredPortal?: string
  ): Promise<LayerResult<CadastralProperty>>;

  /**
   * Look up horizontal division units for a given 14- or 20-character cadastral reference.
   */
  getUnitsByCadastralReference(refcat: string): Promise<CadastralUnitsResponse>;

  /**
   * Look up real building or parcel geometry (WFS INSPIRE) for a given cadastral reference.
   */
  getGeometryByCadastralReference(refcat: string): Promise<CadastralGeometry>;

  /**
   * Look up surrounding buildings/parcels for 3D urban context and solar simulation.
   */
  getSurroundingsByCadastralReference(refcat: string): Promise<BuildingSurroundingsDTO>;
  getSurroundingsByBbox?(bbox: [number, number, number, number]): Promise<BuildingSurroundingsDTO>;
}

export interface IINEProvider {
  /**
   * Retrieve income distribution (ADRH) for a given 10-character census tract code.
   */
  getIncomeByCensusSection(censusSectionCode: string): Promise<LayerResult<CensusTractIncome>>;

  /**
   * Resolve coordinates and municipality to a 10-character census tract code.
   */
  resolveCensusSection(
    latitude: number,
    longitude: number,
    provinceCode?: string,
    municipalityCode?: string
  ): Promise<LayerResult<string>>;
}

export interface ISICAProvider {
  /**
   * Retrieve strategic acoustic noise map data (Lden) for geographic coordinates or pre-calculated census tract.
   */
  getNoiseData(
    latitude: number,
    longitude: number,
    censusSectionCode?: string,
    waitUntil?: (promise: Promise<unknown>) => void
  ): Promise<LayerResult<NoiseData>>;
}

export interface ISNCZIProvider {
  /**
   * Retrieve flood hazard cartography and return period risk for geographic coordinates or pre-calculated census tract.
   */
  getFloodRiskData(
    latitude: number,
    longitude: number,
    censusSectionCode?: string,
    waitUntil?: (promise: Promise<unknown>) => void
  ): Promise<LayerResult<FloodRiskData>>;
}

export interface ISERPAVIProvider {
  /**
   * Calculate reference rental price benchmark range (€/m² and €/month)
   * based on cadastral property characteristics and official stressed housing zone status.
   */
  getRentalBenchmark(
    property: CadastralProperty,
    censusSectionCode?: string
  ): Promise<LayerResult<RentalBenchmark>>;
}

export interface ICivicConnectivityProvider {
  /**
   * Calculate 15-minute civic connectivity and proximity indicators to essential public services.
   */
  getConnectivityData(
    latitude: number,
    longitude: number,
    context?: { municipality?: string; street?: string }
  ): Promise<LayerResult<CivicConnectivityData>>;
  getConnectivityByCoordinates?(
    latitude: number,
    longitude: number,
    context?: { municipality?: string; street?: string }
  ): Promise<LayerResult<CivicConnectivityData>>;
}

export interface IUrbanPlanningProvider {
  /**
   * Retrieve official SIU land classification and planning ordinances for a property.
   */
  getUrbanPlanningData(property: CadastralProperty): Promise<LayerResult<UrbanPlanningData>>;
  getUrbanPlanning?(property: CadastralProperty): Promise<LayerResult<UrbanPlanningData>>;
}

export interface IAirQualityProvider {
  /**
   * Retrieve official MITECO European Air Quality Index (AQI) and pollutants for coordinates.
   */
  getAirQualityData(latitude: number, longitude: number): Promise<LayerResult<AirQualityData>>;
  getAirQuality?(latitude: number, longitude: number): Promise<LayerResult<AirQualityData>>;
}

export interface EnvironmentalAggregateResult {
  data: EnvironmentalData;
  layers: {
    sica: LayerResult<NoiseData>;
    snczi: LayerResult<FloodRiskData>;
    airQuality: LayerResult<AirQualityData>;
  };
}

export interface IEnvironmentalProvider {
  readonly sica: ISICAProvider;
  readonly snczi: ISNCZIProvider;
  readonly airQuality?: IAirQualityProvider;

  /**
   * Aggregates environmental indicators (acoustic noise, fluvial flood risk, air quality)
   * alongside typed per-layer status metadata.
   */
  getEnvironmentalData(
    latitude: number,
    longitude: number,
    censusSectionCode?: string,
    waitUntil?: (promise: Promise<unknown>) => void
  ): Promise<EnvironmentalAggregateResult>;
}

export interface ICEEProvider {
  /**
   * Look up official Energy Performance Certificate (CEE) or compute normative thermal CTE fallback.
   */
  getEnergyCertificate(property: CadastralProperty): Promise<LayerResult<EnergyPerformanceCertificate>>;
}

export interface ILongitudinalMarketProvider {
  /**
   * Retrieve historical housing price index (INE IPV) and income evolution (INE ADRH) for census tract.
   */
  getMarketTrends(
    property: CadastralProperty,
    censusSectionCode: string,
    currentIncome?: number
  ): Promise<NeighborhoodTrends>;
}

export interface IRadonProvider {
  /**
   * Evaluate CTE DB-HS 6 radon municipal hazard zone and dwelling mitigation requirements.
   */
  getRadonEvaluation(
    municipalityCode: string,
    provinceCode?: string,
    floorLevel?: number,
    unitsCount?: number
  ): Promise<LayerResult<RadonEvaluationDTO>>;
}

export interface IVutProvider {
  /**
   * Evaluate INE tourist dwelling saturation and calculate civic coexistence impact.
   */
  getVutEvaluation(
    censusSectionId: string,
    coords?: { latitude: number; longitude: number }
  ): Promise<LayerResult<VutEvaluationDTO>>;
}

export interface IMunicipalityProvider {
  /**
   * List or search Spanish municipalities with aggregated income, radon and rental status.
   */
  listMunicipalities(params?: {
    query?: string;
    province?: string;
    page?: number;
    limit?: number;
  }): Promise<{ items: MunicipalitySummaryDTO[]; total: number; page: number; limit: number }>;

  /**
   * Retrieve rich municipal profile and aggregated civic intelligence by canonical slug or 5-digit INE code.
   */
  getBySlugOrCode(slugOrCode: string): Promise<MunicipalityDetailDTO>;
}

export interface ITransitProvider {
  /**
   * Retrieve GTFS/NAP transit accessibility (5/10/15-min stops, headways, hub times)
   * with explicit coverage percentage (`out_of_coverage` when partial or absent).
   */
  getTransitAccessibility(
    latitude: number,
    longitude: number,
    municipalityCode?: string
  ): Promise<LayerResult<TransitAccessibility>>;
}

export interface IBroadbandProvider {
  /**
   * Retrieve SETELECO / CNMC broadband (FTTH & 5G) coverage with explicit
   * territorial granularity (`parcel` | `population_entity` | `municipality`).
   */
  getBroadbandCoverage(
    municipalityCode?: string,
    cadastralReference?: string
  ): Promise<LayerResult<BroadbandCoverage>>;
}

export interface ISecurityProvider {
  /**
   * Retrieve Ministerio del Interior (SEC) municipal criminalidad trends (>20,000 hab.)
   * or `out_of_coverage` paired with official provincial <=20,000 hab. remainder context.
   */
  getSecurityData(
    municipalityCode?: string,
    provinceCode?: string
  ): Promise<LayerResult<MunicipalSecurityData>>;
}

export interface IObservatoryProvider {
  listMunicipalities(params?: {
    q?: string;
    province?: string;
    stressedOnly?: boolean;
    page?: number;
    limit?: number;
  }): Promise<{ items: MunicipalObservatoryRecord[]; total: number; page: number; limit: number }>;

  getByMunicipalityCode(code: string): Promise<MunicipalObservatoryRecord | null>;

  exportAll(params?: {
    q?: string;
    province?: string;
    stressedOnly?: boolean;
  }): Promise<MunicipalObservatoryRecord[]>;
}

export interface ICopilotProvider {
  generateExplanation(input: {
    question: string;
    facts: DossierFact[];
    lang: CopilotLanguage;
    env?: CloudflareEnv;
  }): Promise<{ rawText: string; model: string }>;
}
