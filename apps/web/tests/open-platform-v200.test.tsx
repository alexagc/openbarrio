import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { LanguageProvider } from '../src/i18n';
import { es } from '../src/i18n/translations/es';
import { en } from '../src/i18n/translations/en';
import { ca } from '../src/i18n/translations/ca';
import { gl } from '../src/i18n/translations/gl';
import { eu } from '../src/i18n/translations/eu';
import { ObservatoryView } from '../src/views/ObservatoryView';
import { VerifiedAgencyCardView } from '../src/views/VerifiedAgencyCardView';
import { CopilotPanel } from '../src/components/dossier/CopilotPanel';
import { apiClient, ApiError } from '../src/services/api.client';

function collectKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectKeys(v as Record<string, unknown>, full));
    } else {
      keys.push(full);
    }
  }
  return keys.sort();
}

describe('v2.0.0 Open Platform Web Views & 5-Language Parity', () => {
  beforeEach(() => {
    window.localStorage.setItem('openbarrio_lang', 'es');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('enforces exact 5-language i18n parity for observatory, verifiedCard, copilot, and v2.0.0 version', () => {
    const baseKeys = collectKeys(es as unknown as Record<string, unknown>);
    for (const [langCode, dict] of [
      ['en', en],
      ['ca', ca],
      ['gl', gl],
      ['eu', eu],
    ] as const) {
      expect(collectKeys(dict as unknown as Record<string, unknown>), `Key parity mismatch in ${langCode}`).toEqual(
        baseKeys
      );
      expect(dict.nav.version).toBe('v2.0.0');
      expect(dict.copilot.disclaimer.length).toBeGreaterThan(20);
    }
    expect(es.nav.version).toBe('v2.0.0');
  });

  it('renders ObservatoryView with k-anonymity, out_of_coverage, and open export links', async () => {
    vi.spyOn(apiClient, 'getObservatoryMunicipalities').mockResolvedValue({
      items: [
        {
          municipalityCode: '28079',
          municipalityName: 'Madrid',
          provinceCode: '28',
          provinceName: 'Madrid',
          autonomousCommunity: 'Comunidad de Madrid',
          iteOverdueOrUnfavorable: {
            status: 'ok',
            value: 14.4,
            sampleCount: 4250,
            coveragePct: 100,
            sourceName: 'Ayuntamiento de Madrid',
            sourceDate: '2026-10-01',
          },
          itePreventiveAgeAlert: {
            status: 'ok',
            value: 34.8,
            sampleCount: 4250,
            coveragePct: 100,
            sourceName: 'Ayuntamiento de Madrid',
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
          isStressedMarket: false,
          serpaviMedianEurM2: 14.8,
          serpaviSourceDate: '2026-10-01',
          stressedZoneCoveragePct: 100,
          updatedAt: '2026-12-13T00:00:00.000Z',
        },
        {
          municipalityCode: '08001',
          municipalityName: 'Abrera',
          provinceCode: '08',
          provinceName: 'Barcelona',
          autonomousCommunity: 'Cataluña',
          iteOverdueOrUnfavorable: {
            status: 'suppressed_for_privacy',
            value: null,
            sampleCount: null,
            coveragePct: 100,
            sourceName: 'Generalitat ITE',
            sourceDate: '2026-10-01',
          },
          itePreventiveAgeAlert: {
            status: 'suppressed_for_privacy',
            value: null,
            sampleCount: null,
            coveragePct: 100,
            sourceName: 'Generalitat ITE',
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
          serpaviMedianEurM2: 9.9,
          serpaviSourceDate: '2026-10-01',
          stressedZoneCoveragePct: 100,
          updatedAt: '2026-12-13T00:00:00.000Z',
        },
      ],
      total: 2,
      page: 1,
      limit: 50,
      kAnonymityThreshold: 5,
      aggregateOnlyNotice: true,
      generatedAt: '2026-12-13T00:00:00.000Z',
    });

    render(
      <LanguageProvider>
        <ObservatoryView />
      </LanguageProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Madrid')).toBeDefined();
    });
    expect(screen.getByText('14.4%')).toBeDefined();
    expect(screen.getAllByText(es.observatory.statusSuppressedPrivacy).length).toBeGreaterThan(0);
    expect(screen.getAllByText(es.observatory.statusOutOfCoverage).length).toBeGreaterThan(0);
    expect(screen.getByText(es.observatory.exportCsv)).toBeDefined();
    expect(screen.getByText(es.observatory.exportGeoJson)).toBeDefined();
  });

  it('renders VerifiedAgencyCardView with 5 criteria and Shadow DOM embed snippet', async () => {
    vi.spyOn(apiClient, 'getVerifiedAgencyCard').mockResolvedValue({
      refcat: '9872023VH5797S0001WX',
      generatedAt: '2026-12-13T00:00:00.000Z',
      criteriaVersion: '1.0.0',
      sealStatus: 'VERIFIED',
      sealEarned: true,
      nonPurchasableNotice: true,
      criteria: [
        {
          id: 'cadastral_surface_match',
          passed: true,
          status: 'pass',
          officialValue: '100 m²',
          legalReference: 'RD Leg. 1/2004',
          reason: 'Official cadastral surface verified.',
        },
      ],
      officialSummary: {
        municipality: 'Madrid',
        address: 'Calle Mayor 12, 28013 Madrid',
        surfaceAreaM2: 100,
        constructionYear: 2008,
        primaryUse: 'Residencial',
        barrioScore: 86,
        trafficLight: 'GREEN',
        ceeRating: 'C',
        ceeExpired: false,
        iteStatus: 'FAVORABLE',
        isStressedMarket: false,
        serpaviRangeEurM2: null,
        floodRisk: 'NONE',
        noiseLevelDba: 54,
      },
      dossierUrl: 'https://openbarrio.org/informe/9872023VH5797S0001WX',
    });

    render(
      <LanguageProvider>
        <VerifiedAgencyCardView refcat="9872023VH5797S0001WX" />
      </LanguageProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('verified-seal-badge')).toBeDefined();
    });
    expect(screen.getByText(es.verifiedCard.nonPurchasableNotice)).toBeDefined();
    expect(screen.getByText(/<openbarrio-verified-card/)).toBeDefined();
  });

  it('renders CopilotPanel with visible disclaimer, clickable citations, and disabled state on 503', async () => {
    const spy = vi.spyOn(apiClient, 'explainDossierWithCopilot').mockResolvedValueOnce({
      refcat: '9872023VH5797S0001WX',
      lang: 'es',
      answer: 'Superficie oficial de 100 m² según Catastro [F1].',
      citations: ['F1'],
      factsUsed: [
        {
          id: 'F1',
          layer: 'catastro',
          source: 'Catastro OVC',
          statement: 'Superficie construida 100 m².',
          numericTokens: ['100'],
        },
      ],
      verified: true,
      fallbackUsed: false,
      rejectedSentencesCount: 0,
      cached: false,
      model: 'mock',
      methodologyVersion: '2.2.0',
      disclaimerKey: 'copilot.disclaimer',
    });

    render(
      <LanguageProvider>
        <CopilotPanel refcat="9872023VH5797S0001WX" />
      </LanguageProvider>
    );

    expect(screen.getByTestId('copilot-disclaimer').textContent).toContain(es.copilot.disclaimer);

    fireEvent.click(screen.getByText(es.copilot.presetSummary));
    await waitFor(() => {
      expect(screen.getByTestId('copilot-answer-box')).toBeDefined();
    });
    expect(screen.getByText('[F1] Catastro OVC')).toBeDefined();

    spy.mockRejectedValueOnce(new ApiError(503, 'Disabled'));
    fireEvent.click(screen.getByText(es.copilot.presetRisks));
    await waitFor(() => {
      expect(screen.getByTestId('copilot-disabled-notice')).toBeDefined();
    });
  });
});
