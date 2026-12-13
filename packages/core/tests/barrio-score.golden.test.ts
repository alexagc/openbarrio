import { describe, it, expect } from 'vitest';
import { calculateBarrioScore } from '../src/scoring/barrio-score.js';
import type { CadastralProperty } from '../src/types/catastro.js';
import type { CensusTractIncome } from '../src/types/ine.js';
import type { EnvironmentalData } from '../src/types/environmental.js';
import type { CivicConnectivityData } from '../src/types/connectivity.js';
import type { UrbanPlanningData } from '../src/types/urban-planning.js';
import type { EnergyPerformanceCertificate } from '../src/types/energy.js';
import type { BuildingInspection } from '../src/types/building-inspection.js';
import type { SeismicHazard } from '../src/types/seismic.js';
import type { VutEvaluationDTO } from '../src/types/vut.js';

const baseNeighborhood: CensusTractIncome = {
  censusSectionCode: '2807901001',
  averageNetHouseholdIncomeEur: 52000,
  averageNetPersonIncomeEur: 23500,
  percentileInMunicipality: 88,
  rankingInCity: { rank: 120, totalSections: 2450 },
  demographics: { medianAge: 44, singlePersonHouseholdPercentage: 28 },
};

const safeEnvironment: EnvironmentalData = {
  noise: {
    dayEveningNightDecibels: 52,
    category: 'QUIET',
    predominantSource: 'ROAD_TRAFFIC',
  },
  floodRisk: {
    level: 'NONE',
    returnPeriodYears: null,
    isInPreferentialFlowZone: false,
  },
  airQuality: {
    aqiIndex: 25,
    category: 'GOOD',
    stationName: 'Plaza del Carmen',
  },
};

const primeConnectivity: CivicConnectivityData = {
  walkScore15Min: 92,
  facilitiesWithin15MinCount: 14,
};

const consolidatedUrban: UrbanPlanningData = {
  landClassification: 'URBAN_CONSOLIDATED',
  zoningCode: 'NZ-1',
  isProtectedLand: false,
  declaredRenovationsCount: 1,
  lastRenovationYear: 2021,
  isStressedHousingZone: false,
};

const classAEnergy: EnergyPerformanceCertificate = {
  ratingEmissions: 'A',
  ratingConsumption: 'A',
  co2Emissions: 6.5,
  scope: 'building',
  isEstimated: false,
};

const favorableIte: BuildingInspection = {
  status: 'FAVORABLE',
  inspectionYear: 2024,
  nextInspectionDueYear: 2034,
  hasDefects: false,
  defectsSummary: [],
  municipalRegistry: 'Ayuntamiento de Madrid',
  isPreventiveAlert: false,
  legalNotice: 'RD-L 7/2015',
};

const lowSeismic: SeismicHazard = {
  basicAccelerationG: 0.04,
  riskLevel: 'VERY_LOW',
  municipalityCode: '28079',
  municipalityName: 'Madrid',
  ncseStandardApplied: 'NCSE_02',
  isVulnerableToSeismic: false,
  regulatoryContext: 'Low seismic risk',
};

const lowVut: VutEvaluationDTO = {
  censusSectionId: '2807901001',
  totalDwellings: 1500,
  vutCount: 15,
  vutBeds: 60,
  vutRatioPct: 1.0,
  saturationRisk: 'low',
  penaltyApplied: 0,
  description: 'Low saturation',
};

function makeProperty(overrides: Partial<CadastralProperty> = {}): CadastralProperty {
  return {
    cadastralReference: '9872023VH5797S0001WX',
    address: {
      street: 'Calle de Alcalá',
      number: '42',
      postalCode: '28014',
      municipality: 'Madrid',
      province: 'Madrid',
    },
    coordinates: { latitude: 40.418, longitude: -3.698, srs: 'EPSG:4326' },
    building: {
      constructionYear: 2018,
      builtSurfaceM2: 120,
      primaryUse: 'Residencial',
      unitsCount: 16,
      hasCommercialGroundFloor: true,
    },
    typology: 'RESIDENTIAL',
    ...overrides,
  };
}

describe('BarrioScore Golden Snapshots (v1.3.2 safety net)', () => {
  it('golden 1: RESIDENTIAL modern prime (all pillars favorable)', () => {
    const score = calculateBarrioScore({
      property: makeProperty(),
      neighborhood: baseNeighborhood,
      environment: safeEnvironment,
      connectivity: primeConnectivity,
      urbanPlanning: consolidatedUrban,
      energy: classAEnergy,
      vut: lowVut,
      buildingInspection: favorableIte,
      seismicHazard: lowSeismic,
    });

    expect(score.subscores).toEqual({
      connectivity: 92,
      building: 100,
      socioeconomic: 84,
      environmental: 94,
      urbanPlanning: 95,
    });
    expect(score.overallScore).toBe(93);
  });

  it('golden 2: RESIDENTIAL vintage with noise, flood ZFP, unfavorable ITE, and seismic vulnerability', () => {
    const vintageProp = makeProperty({
      building: {
        constructionYear: 1965,
        builtSurfaceM2: 85,
        primaryUse: 'Residencial',
        unitsCount: 120,
        hasCommercialGroundFloor: false,
      },
    });
    const modestNeighborhood: CensusTractIncome = {
      ...baseNeighborhood,
      averageNetHouseholdIncomeEur: 21000,
      percentileInMunicipality: 20,
    };
    const riskyEnv: EnvironmentalData = {
      noise: { dayEveningNightDecibels: 72, category: 'NOISY', predominantSource: 'ROAD_TRAFFIC' },
      floodRisk: { level: 'MEDIUM', returnPeriodYears: 100, isInPreferentialFlowZone: true },
    };
    const unfavorableIte: BuildingInspection = {
      ...favorableIte,
      status: 'UNFAVORABLE',
      hasDefects: true,
      defectsSummary: ['Facade cracks'],
    };
    const highSeismic: SeismicHazard = {
      ...lowSeismic,
      basicAccelerationG: 0.19,
      riskLevel: 'HIGH',
      municipalityCode: '18087',
      municipalityName: 'Granada',
      ncseStandardApplied: 'PRE_REGULATION',
      isVulnerableToSeismic: true,
    };

    const score = calculateBarrioScore({
      property: vintageProp,
      neighborhood: modestNeighborhood,
      environment: riskyEnv,
      connectivity: { walkScore15Min: 60, facilitiesWithin15MinCount: 5 },
      urbanPlanning: {
        landClassification: 'URBAN_CONSOLIDATED',
        isProtectedLand: false,
        declaredRenovationsCount: 0,
        lastRenovationYear: null,
        isStressedHousingZone: false,
      },
      buildingInspection: unfavorableIte,
      seismicHazard: highSeismic,
    });

    expect(score.subscores).toEqual({
      connectivity: 60,
      building: 22,
      socioeconomic: 25,
      environmental: 31,
      urbanPlanning: 95,
    });
    expect(score.overallScore).toBe(44);
  });

  it('golden 3: RESIDENTIAL substandard commercial-to-residential ground floor', () => {
    const substandardProp = makeProperty({
      cadastralReference: '9872023VH5797S0002AB',
      typology: 'RESIDENTIAL',
      building: {
        constructionYear: 1990,
        builtSurfaceM2: 45,
        primaryUse: 'Comercial',
        unitsCount: 1,
        hasCommercialGroundFloor: false,
      },
      unit: {
        cadastralReference: '9872023VH5797S0002AB',
        floor: 'PB',
        door: '01',
        use: 'Comercial',
        builtSurfaceM2: 45,
      },
    });

    const score = calculateBarrioScore({
      property: substandardProp,
      neighborhood: baseNeighborhood,
      environment: safeEnvironment,
      connectivity: primeConnectivity,
      urbanPlanning: consolidatedUrban,
    });

    expect(score.subscores).toEqual({
      connectivity: 92,
      building: 70,
      socioeconomic: 84,
      environmental: 94,
      urbanPlanning: 70,
    });
    expect(score.overallScore).toBe(82);
  });

  it('golden 4: VACANT_PLOT typology weighting and scoring', () => {
    const vacantPlot = makeProperty({
      cadastralReference: '000100200VK4713D0001AZ',
      typology: 'VACANT_PLOT',
      building: {
        constructionYear: 0,
        builtSurfaceM2: 0,
        plotSurfaceM2: 500,
        primaryUse: 'Solar Urbano',
        unitsCount: 0,
        hasCommercialGroundFloor: false,
      },
    });

    const score = calculateBarrioScore({
      property: vacantPlot,
      neighborhood: baseNeighborhood,
      environment: safeEnvironment,
      connectivity: primeConnectivity,
      urbanPlanning: consolidatedUrban,
    });

    expect(score.subscores).toEqual({
      connectivity: 92,
      building: 95,
      socioeconomic: 84,
      environmental: 94,
      urbanPlanning: 95,
    });
    expect(score.overallScore).toBe(92);
  });

  it('golden 5: RUSTIC typology weighting and scoring', () => {
    const rusticProp = makeProperty({
      cadastralReference: '28079A001000010000AB',
      typology: 'RUSTIC',
      building: {
        constructionYear: 0,
        builtSurfaceM2: 0,
        plotSurfaceM2: 12000,
        primaryUse: 'Agrario',
        unitsCount: 0,
        hasCommercialGroundFloor: false,
      },
    });

    const score = calculateBarrioScore({
      property: rusticProp,
      neighborhood: baseNeighborhood,
      environment: safeEnvironment,
      connectivity: { walkScore15Min: 30, facilitiesWithin15MinCount: 1 },
      urbanPlanning: {
        landClassification: 'RUSTIC_PROTECTED',
        isProtectedLand: true,
        declaredRenovationsCount: 0,
        lastRenovationYear: null,
        isStressedHousingZone: false,
      },
    });

    expect(score.subscores).toEqual({
      connectivity: 30,
      building: 85,
      socioeconomic: 84,
      environmental: 94,
      urbanPlanning: 20,
    });
    expect(score.overallScore).toBe(60);
  });

  it('golden 6: INDUSTRIAL typology weighting and scoring', () => {
    const industrialProp = makeProperty({
      cadastralReference: '8839201VK4713D0001AZ',
      typology: 'INDUSTRIAL',
      building: {
        constructionYear: 2012,
        builtSurfaceM2: 2500,
        primaryUse: 'Industrial',
        unitsCount: 1,
        hasCommercialGroundFloor: false,
      },
    });

    const score = calculateBarrioScore({
      property: industrialProp,
      neighborhood: baseNeighborhood,
      environment: safeEnvironment,
      connectivity: primeConnectivity,
      urbanPlanning: consolidatedUrban,
    });

    expect(score.subscores).toEqual({
      connectivity: 92,
      building: 95,
      socioeconomic: 84,
      environmental: 94,
      urbanPlanning: 95,
    });
    expect(score.overallScore).toBe(93);
  });

  it('golden 7: COMMERCIAL typology scoring', () => {
    const commercialProp = makeProperty({
      typology: 'COMMERCIAL',
      building: {
        constructionYear: 2008,
        builtSurfaceM2: 180,
        primaryUse: 'Comercial',
        unitsCount: 2,
        hasCommercialGroundFloor: true,
      },
    });

    const score = calculateBarrioScore({
      property: commercialProp,
      neighborhood: baseNeighborhood,
      environment: safeEnvironment,
      connectivity: primeConnectivity,
      urbanPlanning: consolidatedUrban,
      energy: classAEnergy,
    });

    expect(score.subscores).toEqual({
      connectivity: 92,
      building: 100,
      socioeconomic: 84,
      environmental: 94,
      urbanPlanning: 95,
    });
    expect(score.overallScore).toBe(93);
  });

  it('golden 8: EQUIPMENT typology scoring', () => {
    const equipmentProp = makeProperty({
      typology: 'EQUIPMENT',
      building: {
        constructionYear: 1995,
        builtSurfaceM2: 1500,
        primaryUse: 'Equipamiento Público',
        unitsCount: 1,
        hasCommercialGroundFloor: false,
      },
    });

    const score = calculateBarrioScore({
      property: equipmentProp,
      neighborhood: baseNeighborhood,
      environment: safeEnvironment,
      connectivity: primeConnectivity,
      urbanPlanning: consolidatedUrban,
    });

    expect(score.subscores).toEqual({
      connectivity: 92,
      building: 95,
      socioeconomic: 84,
      environmental: 94,
      urbanPlanning: 95,
    });
    expect(score.overallScore).toBe(92);
  });

  it('golden 9: v2.0.0 absent SICA acoustic source keeps flood score without green light', () => {
    const score = calculateBarrioScore({
      property: makeProperty(),
      neighborhood: baseNeighborhood,
      environment: { floodRisk: safeEnvironment.floodRisk },
      connectivity: primeConnectivity,
      urbanPlanning: consolidatedUrban,
      layers: {
        sica: { status: 'unavailable', sourceName: 'MITECO SICA', reason: 'timeout' },
        snczi: { status: 'ok', sourceName: 'MITECO SNCZI' },
      },
    });

    expect(score.subscores.environmental).toBe(100);
    expect(score.pillarTrafficLights?.environmental).toBe('UNCERTAIN');
    expect(score.trafficLight).toBe('AMBER');
    expect(score.coverage?.missingCriticalLayers).toEqual(['sica']);
  });

  it('golden 10: v2.0.0 <= 2 pillars available yields UNCERTAIN traffic light and renormalized weights', () => {
    const score = calculateBarrioScore({
      property: makeProperty(),
      neighborhood: baseNeighborhood,
    });

    expect(score.subscores.connectivity).toBe(0);
    expect(score.subscores.environmental).toBe(0);
    expect(score.subscores.urbanPlanning).toBe(0);
    expect(score.coverage?.pillarsWithData).toBe(2);
    expect(score.trafficLight).toBe('UNCERTAIN');
    expect(score.scoreConfidence).toBe('uncertain');
    expect(score.weightsUsed).toEqual({
      connectivity: 0,
      building: 0.25 / 0.45,
      socioeconomic: 0.20 / 0.45,
      environmental: 0,
      urbanPlanning: 0,
    });
  });

  it('golden 11: v2.2.0 security and CAMS 10km air-quality grid carry zero BarrioScore impact', () => {
    const base = calculateBarrioScore({
      property: makeProperty(),
      neighborhood: baseNeighborhood,
      environment: {
        noise: safeEnvironment.noise,
        floodRisk: safeEnvironment.floodRisk,
      },
      connectivity: primeConnectivity,
      urbanPlanning: consolidatedUrban,
    });

    const withInformativeLayers = calculateBarrioScore({
      property: makeProperty(),
      neighborhood: baseNeighborhood,
      environment: {
        noise: safeEnvironment.noise,
        floodRisk: safeEnvironment.floodRisk,
        airQuality: {
          aqiIndex: 140,
          category: 'POOR',
          stationName: 'Copernicus CAMS 0.1° Cell',
          resolution: 'cams_grid_10km',
          informativeOnly: true,
        },
      },
      connectivity: primeConnectivity,
      urbanPlanning: consolidatedUrban,
      security: {
        municipalityCode: '28079',
        municipalityName: 'Madrid',
        granularity: 'municipality',
        populationRef: 3416771,
        periodLabel: '2026-Q2',
        sourceDate: '2026-09-01',
        totalOffensesPer1000Hab: 95.0,
        conventionalOffensesPer1000Hab: 80.0,
        homeBurglariesPer1000Hab: 3.1,
        yoyChangePct: 12.0,
        historicalSeries: [],
        autonomousCommunityName: 'Comunidad de Madrid',
        autonomousCommunityRatePer1000Hab: 30.0,
        nationalRatePer1000Hab: 25.0,
        informativeOnly: true,
      },
    });

    expect(withInformativeLayers.overallScore).toBe(base.overallScore);
    expect(withInformativeLayers.subscores).toEqual(base.subscores);
    expect(withInformativeLayers.methodologyVersion).toBe('2.2.0');
  });

  it('golden 12: v2.2.0 explicit out_of_ordinance penalizes urbanPlanning by -20 while out_of_coverage renormalizes', () => {
    const outOfOrdinance = calculateBarrioScore({
      property: makeProperty(),
      neighborhood: baseNeighborhood,
      environment: safeEnvironment,
      connectivity: primeConnectivity,
      urbanPlanning: {
        ...consolidatedUrban,
        outOfOrdinanceStatus: 'OUT_OF_ORDINANCE',
      },
    });
    expect(outOfOrdinance.subscores.urbanPlanning).toBe(75);
    expect(outOfOrdinance.keyRisks.some((r) => r.includes('fuera de ordenación'))).toBe(true);

    const outOfPilot = calculateBarrioScore({
      property: makeProperty(),
      neighborhood: baseNeighborhood,
      environment: safeEnvironment,
      connectivity: primeConnectivity,
      layers: {
        urbanPlanning: {
          status: 'out_of_coverage',
          sourceName: 'Planeamiento Municipal',
          reason: 'no_coverage',
          coveragePct: 3.02,
        },
      },
    });
    expect(outOfPilot.subscores.urbanPlanning).toBe(0);
    expect(outOfPilot.weightsUsed?.urbanPlanning).toBe(0);
    expect(outOfPilot.coverage?.pillarsWithData).toBe(4);
  });
});
