import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { LanguageProvider } from '../src/i18n';
import { PublicTransparencyView } from '../src/views/PublicTransparencyView';
import { parseLocalizedRoute, getLocalizedPath } from '../src/utils/seo-routes';
import { useWorkspaceStore } from '../src/store/workspace.store';

describe('/transparencia View & Multilingual Routing', () => {
  it('routes /transparencia and its 5-language paths to public-transparency viewMode', () => {
    expect(parseLocalizedRoute('/transparencia')).toEqual({
      viewMode: 'public-transparency',
      lang: 'es',
      isEmbed: false,
    });
    expect(parseLocalizedRoute('/transparency')).toEqual({
      viewMode: 'public-transparency',
      lang: 'en',
      isEmbed: false,
    });
    expect(parseLocalizedRoute('/ca/transparencia')).toEqual({
      viewMode: 'public-transparency',
      lang: 'ca',
      isEmbed: false,
    });
    expect(parseLocalizedRoute('/gl/transparencia')).toEqual({
      viewMode: 'public-transparency',
      lang: 'gl',
      isEmbed: false,
    });
    expect(parseLocalizedRoute('/gardentasuna')).toEqual({
      viewMode: 'public-transparency',
      lang: 'eu',
      isEmbed: false,
    });

    expect(getLocalizedPath('public-transparency', 'es')).toBe('/transparencia');
    expect(getLocalizedPath('public-transparency', 'en')).toBe('/transparency');
    expect(getLocalizedPath('public-transparency', 'eu')).toBe('/gardentasuna');
    // Official sources catalog remains intact on /fuentes-oficiales
    expect(parseLocalizedRoute('/fuentes-oficiales').viewMode).toBe('transparency');
  });

  it('renders neutrality pledge, placeholder costs without fabricated figures, and privacy/methodology links', () => {
    render(
      <LanguageProvider>
        <PublicTransparencyView />
      </LanguageProvider>
    );

    const pledge = screen.getByTestId('transparency-neutrality-pledge');
    expect(pledge.textContent).toContain('BarrioScore');

    const costsSummary = screen.getByTestId('transparency-costs-summary');
    expect(costsSummary.textContent).toContain('Pendiente de publicar');

    const costsTable = screen.getByTestId('transparency-costs-table');
    expect(costsTable.textContent).toContain('Cloudflare');
    expect(costsTable.textContent).toContain('Pendiente de configurar');
    expect(costsTable.textContent).not.toMatch(/\d+\.\d{2}\s*€/);

    const fundingSection = screen.getByTestId('transparency-funding-section');
    expect(fundingSection.textContent).toContain('GitHub Sponsors');
    expect(fundingSection.textContent).toContain('Open Collective');

    fireEvent.click(screen.getByTestId('transparency-privacy-link'));
    expect(useWorkspaceStore.getState().viewMode).toBe('privacy');

    fireEvent.click(screen.getByTestId('transparency-methodology-link'));
    expect(useWorkspaceStore.getState().viewMode).toBe('methodology');
  });
});
