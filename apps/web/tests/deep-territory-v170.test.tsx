import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import type {
  AirQualityData,
  MunicipalSecurityData,
  SourcesStatusResponse,
  UrbanPlanningData,
} from '@openbarrio/core';
import { LanguageProvider } from '../src/i18n';
import { UrbanPlanningCard } from '../src/components/dossier/UrbanPlanningCard';
import { MunicipalSecurityCard } from '../src/components/dossier/MunicipalSecurityCard';
import { AirQualityHealthCard } from '../src/components/dossier/AirQualityHealthCard';
import { isInsideUrbanPlanningPilot } from '../src/components/map/MapView';
import { MethodologyView } from '../src/views/MethodologyView';
import { SourcesStatusView } from '../src/views/SourcesStatusView';
import { apiClient } from '../src/services/api.client';

const SAMPLE_PLANNING_MADRID: UrbanPlanningData = {
  landClassification: 'URBAN_CONSOLIDATED',
  zoningCode: 'NZ-1.3',
  isProtectedLand: false,
  declaredRenovationsCount: 0,
  lastRenovationYear: null,
  isStressedHousingZone: false,
  pilotRegion: 'MADRID',
  rawClassificationLabel: 'Suelo Urbano Consolidado',
  ordinanceLabel: 'Norma Zonal 1 Grado 3',
  outOfOrdinanceStatus: null,
  sourceDataset: 'SIGMA_Madrid_2026',
  sourceDate: '2026-09-01',
  municipalityOfficialNotice: true,
};

const SAMPLE_SECURITY_MUNICIPAL: MunicipalSecurityData = {
  municipalityCode: '28079',
  municipalityName: 'Madrid',
  provinceCode: '28',
  provinceName: 'Madrid',
  granularity: 'municipality',
  populationRef: 3332035,
  periodLabel: '2026-Q2',
  sourceDate: '2026-09-15',
  totalOffensesPer1000Hab: 58.4,
  conventionalOffensesPer1000Hab: 49.1,
  homeBurglariesPer1000Hab: 2.15,
  yoyChangePct: -1.8,
  historicalSeries: [
    { period: '2023', totalOffensesPer1000Hab: 61.2 },
    { period: '2024', totalOffensesPer1000Hab: 59.5 },
    { period: '2025', totalOffensesPer1000Hab: 58.4 },
  ],
  autonomousCommunityName: 'Comunidad de Madrid',
  autonomousCommunityRatePer1000Hab: 54.0,
  nationalRatePer1000Hab: 47.6,
  informativeOnly: true,
};

const SAMPLE_AIR_STATION: AirQualityData = {
  aqiIndex: 28,
  category: 'FAIR',
  stationName: 'Escuelas Aguirre (ES1234A)',
  stationCode: 'ES1234A',
  stationDistanceMeters: 1460,
  resolution: 'station_point',
  sourceDate: '2026-11-28',
  maxRepresentativenessMeters: 15000,
  informativeOnly: false,
  no2MicrogramsM3: 24.5,
  pm25MicrogramsM3: 9.8,
  pm10MicrogramsM3: 18.2,
  o3MicrogramsM3: 41.0,
};

describe('v1.7.0 Deep Territory Components & Guardrails', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.setItem('openbarrio_lang', 'es');
  });

  describe('UrbanPlanningCard', () => {
    it('omits out-of-ordinance row when null and always displays municipal statutory notice', () => {
      render(
        <LanguageProvider>
          <UrbanPlanningCard
            planning={SAMPLE_PLANNING_MADRID}
            layerStatus={{ status: 'ok', sourceName: 'SIGMA Madrid' }}
          />
        </LanguageProvider>
      );

      expect(screen.getByTestId('urban-planning-card').textContent).toContain('Norma Zonal 1 Grado 3');
      expect(screen.queryByTestId('urban-planning-out-of-ordinance')).toBeNull();
      expect(screen.getByTestId('urban-planning-statutory-notice').textContent).toContain('Ayuntamiento');
    });

    it('renders out-of-ordinance row only when explicitly declared', () => {
      render(
        <LanguageProvider>
          <UrbanPlanningCard
            planning={{ ...SAMPLE_PLANNING_MADRID, pilotRegion: 'EUSKADI', outOfOrdinanceStatus: 'OUT_OF_ORDINANCE' }}
            layerStatus={{ status: 'ok', sourceName: 'GeoEuskadi Udalplan' }}
          />
        </LanguageProvider>
      );

      expect(screen.getByTestId('urban-planning-out-of-ordinance').textContent).toContain('Fuera de ordenación declarado');
    });

    it('renders honest 3.02% pilot notice when out_of_coverage', () => {
      render(
        <LanguageProvider>
          <UrbanPlanningCard
            layerStatus={{ status: 'out_of_coverage', sourceName: 'Planeamiento WFS', coveragePct: 3.02 }}
          />
        </LanguageProvider>
      );

      expect(screen.getByTestId('urban-planning-out-of-pilot').textContent).toContain('3,02 %');
      expect(screen.getByTestId('urban-planning-statutory-notice')).toBeTruthy();
    });
  });

  describe('MunicipalSecurityCard (Strict Non-Stigmatizing Neutrality)', () => {
    it('renders municipal trend, comparison benchmarks, and ZERO red/amber/green classes', () => {
      const { container } = render(
        <LanguageProvider>
          <MunicipalSecurityCard
            security={SAMPLE_SECURITY_MUNICIPAL}
            layerStatus={{ status: 'ok', sourceName: 'Ministerio del Interior SEC' }}
          />
        </LanguageProvider>
      );

      expect(screen.getByTestId('municipal-security-card').textContent).toContain('58.4');
      expect(screen.getByTestId('municipal-security-card').textContent).toContain('2.15');
      expect(screen.getByTestId('municipal-security-card').textContent).toContain('-1.8%');
      expect(screen.getByTestId('municipal-security-card').textContent).toContain('47.6');
      expect(screen.getByTestId('security-granularity-disclaimer')).toBeTruthy();
      expect(screen.queryByTestId('security-rural-context-banner')).toBeNull();

      expect(container.innerHTML).not.toMatch(/(red|rose|amber|yellow|emerald|green)-/);
    });

    it('renders rural provincial-remainder explanatory banner when <= 20,000 hab.', () => {
      const { container } = render(
        <LanguageProvider>
          <MunicipalSecurityCard
            security={{
              ...SAMPLE_SECURITY_MUNICIPAL,
              municipalityCode: '28020',
              municipalityName: 'Buitrago del Lozoya',
              granularity: 'provincial_rural_remainder',
              populationRef: 1950,
            }}
            layerStatus={{ status: 'out_of_coverage', sourceName: 'Ministerio del Interior SEC', coveragePct: 5.3 }}
          />
        </LanguageProvider>
      );

      expect(screen.getByTestId('security-rural-context-banner').textContent).toContain('5,30 %');
      expect(screen.getByTestId('security-status-pill')).toBeTruthy();
      expect(container.innerHTML).not.toMatch(/(red|rose|amber|yellow|emerald|green)-/);
    });
  });

  describe('AirQualityHealthCard', () => {
    it('declares <= 15 km point station resolution without deceptive interpolation', () => {
      render(
        <LanguageProvider>
          <AirQualityHealthCard
            airQuality={SAMPLE_AIR_STATION}
            layerStatus={{ status: 'ok', sourceName: 'MITECO Calidad del Aire' }}
          />
        </LanguageProvider>
      );

      expect(screen.getByTestId('air-quality-resolution-badge').textContent).toContain('15 km');
      expect(screen.getByTestId('air-quality-health-card').textContent).toContain('28');
      expect(screen.getByTestId('air-quality-health-card').textContent).toContain('1.5 km');
    });

    it('marks Copernicus CAMS 10x10 km grid as informational (0 score weight)', () => {
      render(
        <LanguageProvider>
          <AirQualityHealthCard
            airQuality={{
              ...SAMPLE_AIR_STATION,
              stationName: 'CAMS Cell 40.4,-3.7',
              stationDistanceMeters: undefined,
              resolution: 'cams_grid_10km',
              informativeOnly: true,
            }}
            layerStatus={{ status: 'ok', sourceName: 'Copernicus CAMS' }}
          />
        </LanguageProvider>
      );

      expect(screen.getByTestId('air-quality-resolution-badge').textContent).toContain('10×10 km');
    });

    it('shows honest out_of_coverage state with 41.2% national figure', () => {
      render(
        <LanguageProvider>
          <AirQualityHealthCard
            layerStatus={{ status: 'out_of_coverage', sourceName: 'MITECO', coveragePct: 41.2 }}
          />
        </LanguageProvider>
      );

      expect(screen.getByTestId('air-quality-missing-state').textContent).toContain('41,2 %');
    });
  });

  describe('Map pilot helper & Documentation views', () => {
    it('detects Madrid and Euskadi pilot bounding boxes accurately', () => {
      expect(isInsideUrbanPlanningPilot(40.4168, -3.7038)).toBe(true); // Madrid
      expect(isInsideUrbanPlanningPilot(43.263, -2.935)).toBe(true); // Bilbao
      expect(isInsideUrbanPlanningPilot(41.3851, 2.1734)).toBe(false); // Barcelona
      expect(isInsideUrbanPlanningPilot(37.3891, -5.9845)).toBe(false); // Seville
    });

    it('renders v1.7.0 territorial rules section on MethodologyView', () => {
      render(
        <LanguageProvider>
          <MethodologyView />
        </LanguageProvider>
      );

      expect(screen.getByTestId('methodology-v170-scope').textContent).toContain('3,02 %');
      expect(screen.getByTestId('methodology-v170-scope').textContent).toContain('0 peso');
    });

    it('renders notes for urbanPlanning, security, and airQuality on SourcesStatusView', async () => {
      const mockResponse: SourcesStatusResponse = {
        generatedAt: '2026-11-30T12:00:00.000Z',
        overallStatus: 'operational',
        sources: [
          {
            key: 'urbanPlanning',
            sourceName: 'Planeamiento Urbanístico WFS/INSPIRE',
            status: 'operational',
            circuitState: 'closed',
            recentFailures: 0,
            lastVerifiedAt: '2026-11-30T11:00:00.000Z',
          },
          {
            key: 'security',
            sourceName: 'Ministerio del Interior SEC',
            status: 'operational',
            circuitState: 'closed',
            recentFailures: 0,
            lastVerifiedAt: '2026-11-30T11:00:00.000Z',
          },
          {
            key: 'airQuality',
            sourceName: 'MITECO Calidad del Aire',
            status: 'operational',
            circuitState: 'closed',
            recentFailures: 0,
            lastVerifiedAt: '2026-11-30T11:00:00.000Z',
          },
        ],
      };

      vi.spyOn(apiClient, 'getSourcesStatus').mockResolvedValueOnce(mockResponse);

      render(
        <LanguageProvider>
          <SourcesStatusView />
        </LanguageProvider>
      );

      await waitFor(() => {
        expect(screen.getByText('Planeamiento Urbanístico WFS/INSPIRE')).toBeTruthy();
      });

      const bodyText = document.body.textContent || '';
      expect(bodyText).toContain('3,02 %');
      expect(bodyText).toContain('5,30 %');
      expect(bodyText).toContain('41,2 %');
    });
  });
});
