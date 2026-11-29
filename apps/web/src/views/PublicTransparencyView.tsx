import {
  parseTransparencyConfig,
  summarizeTransparencyCosts,
  type TransparencyConfig,
} from '@openbarrio/core';
import {
  ArrowLeft,
  BookOpen,
  Database,
  ExternalLink,
  HeartHandshake,
  Lock,
  Map as MapIcon,
  Server,
  ShieldCheck,
} from 'lucide-react';
import { Header } from '../components/landing/Header';
import { Footer } from '../components/landing/Footer';
import { SeoHead } from '../components/common/SeoHead';
import { useWorkspaceStore } from '../store/workspace.store';
import { useTranslation } from '../i18n';

export interface PublicTransparencyViewProps {
  configOverride?: TransparencyConfig;
}

export function PublicTransparencyView({ configOverride }: PublicTransparencyViewProps = {}) {
  const { language, t } = useTranslation();
  const setViewMode = useWorkspaceStore((s) => s.setViewMode);

  const config =
    configOverride ??
    parseTransparencyConfig(
      import.meta.env.VITE_TRANSPARENCY_CONFIG_JSON as string | undefined
    );
  const costSummary = summarizeTransparencyCosts(config);

  return (
    <div className="min-h-screen min-h-[100dvh] flex flex-col bg-background text-on-surface">
      <Header onOpenMap={() => setViewMode('map')} />

      <SeoHead
        viewMode="public-transparency"
        lang={language}
        title={t('publicTransparency.seoTitle')}
        description={t('publicTransparency.seoDescription')}
      />

      <main className="flex-1 flex flex-col items-center py-10 px-space-md sm:px-space-lg lg:px-space-xl">
        <div className="w-full max-w-6xl space-y-8">
          {/* Top navigation */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setViewMode('landing')}
              className="inline-flex items-center gap-2 text-xs font-mono text-primary hover:text-primary-container px-3 py-1.5 rounded bg-surface-container border border-outline-variant transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t('common.backToHome')}</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('map')}
              className="inline-flex items-center gap-1.5 text-xs font-mono text-on-surface px-3 py-1.5 rounded bg-surface-container-high border border-outline-variant hover:border-primary transition-colors cursor-pointer"
            >
              <MapIcon className="w-4 h-4 text-primary" />
              <span>{t('common.exploreInGis')}</span>
            </button>
          </div>

          {/* Hero */}
          <section className="p-6 rounded-xl bg-surface-container-low border border-outline-variant space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-mono text-xs font-medium">
              <ShieldCheck className="w-4 h-4" />
              <span>{t('publicTransparency.badge')}</span>
            </div>
            <h1 className="font-headline text-3xl sm:text-4xl font-bold text-on-surface">
              {t('publicTransparency.title')}
            </h1>
            <p className="font-body text-sm sm:text-base text-on-surface-variant max-w-4xl leading-relaxed">
              {t('publicTransparency.subtitle')}
            </p>
          </section>

          {/* 1. Neutrality & Non-Profit Pledge */}
          <section
            data-testid="transparency-neutrality-pledge"
            className="p-6 rounded-xl bg-surface-container border border-primary/40 space-y-3"
          >
            <div className="flex items-center gap-2 text-primary font-headline text-lg font-bold">
              <ShieldCheck className="w-5 h-5 shrink-0" />
              <h2>{t('publicTransparency.neutralityTitle')}</h2>
            </div>
            <p className="text-sm text-on-surface font-semibold leading-relaxed">
              {t('publicTransparency.neutralityPledge')}
            </p>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              {t('publicTransparency.neutralityDetail')}
            </p>
          </section>

          {/* 2. Real Infrastructure Costs (Configurable Placeholders, zero fabricated figures) */}
          <section
            data-testid="transparency-costs-table"
            className="p-6 rounded-xl bg-surface-container border border-outline-variant space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Server className="w-5 h-5 text-primary" />
                <h2 className="font-headline text-lg font-bold text-on-surface">
                  {t('publicTransparency.costsTitle')}
                </h2>
              </div>
              <span className="px-2.5 py-1 rounded bg-surface-container-high border border-outline-variant font-mono text-[11px] text-on-surface-variant">
                {config.isPlaceholder || !config.lastUpdated
                  ? t('publicTransparency.costsPlaceholderStatus')
                  : t('publicTransparency.costsUpdatedLabel', { date: config.lastUpdated })}
              </span>
            </div>

            <p className="text-xs text-on-surface-variant leading-relaxed">
              {t('publicTransparency.costsDesc')}
            </p>

            {/* Total Monthly / Annual Summary Cards */}
            <div
              data-testid="transparency-costs-summary"
              className="grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              <div className="p-4 rounded-lg bg-surface-container-low border border-outline-variant space-y-1">
                <div className="text-[11px] font-mono text-on-surface-variant">
                  {t('publicTransparency.totalMonthlyLabel')}
                </div>
                <div className="text-xl font-headline font-bold text-on-surface">
                  {costSummary.monthlyTotalEur !== null
                    ? `${costSummary.monthlyTotalEur.toFixed(2)} €`
                    : t('publicTransparency.totalPending')}
                </div>
              </div>
              <div className="p-4 rounded-lg bg-surface-container-low border border-outline-variant space-y-1">
                <div className="text-[11px] font-mono text-on-surface-variant">
                  {t('publicTransparency.totalAnnualLabel')}
                </div>
                <div className="text-xl font-headline font-bold text-on-surface">
                  {costSummary.annualTotalEur !== null
                    ? `${costSummary.annualTotalEur.toFixed(2)} €`
                    : t('publicTransparency.totalPending')}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto border border-outline-variant rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-surface-container-high border-b border-outline-variant font-mono text-[11px] text-on-surface-variant">
                    <th className="p-3">{t('publicTransparency.colProvider')}</th>
                    <th className="p-3">{t('publicTransparency.colService')}</th>
                    <th className="p-3">{t('publicTransparency.colCycle')}</th>
                    <th className="p-3">{t('publicTransparency.colAmount')}</th>
                    <th className="p-3">{t('publicTransparency.colNotes')}</th>
                  </tr>
                </thead>
                <tbody>
                  {config.costs.map((item) => (
                    <tr
                      key={item.id}
                      className="border-b border-outline-variant/60 last:border-b-0"
                    >
                      <td className="p-3 font-semibold text-on-surface">{item.provider}</td>
                      <td className="p-3 text-on-surface">{item.service}</td>
                      <td className="p-3 font-mono text-on-surface-variant">
                        {item.billingCycle === 'monthly'
                          ? t('publicTransparency.cycleMonthly')
                          : t('publicTransparency.cycleAnnual')}
                      </td>
                      <td className="p-3 font-mono">
                        {item.isPlaceholder || item.amountEur === null ? (
                          <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[11px]">
                            {t('publicTransparency.placeholderAmountBadge')}
                          </span>
                        ) : (
                          <span className="font-bold text-emerald-400">
                            {item.amountEur.toFixed(2)} €
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-on-surface-variant">{t(item.notesKey)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 3 & 4. Privacy + Methodology + Sources Cross-Links */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section className="p-5 rounded-xl bg-surface-container-low border border-outline-variant space-y-3">
              <h2 className="font-headline text-base font-bold text-on-surface flex items-center gap-2">
                <Lock className="w-4 h-4 text-primary" />
                <span>{t('publicTransparency.privacyTitle')}</span>
              </h2>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                {t('publicTransparency.privacyDesc')}
              </p>
              <button
                type="button"
                data-testid="transparency-privacy-link"
                onClick={() => setViewMode('privacy')}
                className="inline-flex items-center gap-1.5 text-xs font-mono text-primary hover:underline cursor-pointer"
              >
                <span>{t('publicTransparency.privacyCta')}</span>
              </button>
            </section>

            <section className="p-5 rounded-xl bg-surface-container-low border border-outline-variant space-y-3">
              <h2 className="font-headline text-base font-bold text-on-surface flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-primary" />
                <span>{t('publicTransparency.methodologyTitle')}</span>
              </h2>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                {t('publicTransparency.methodologyDesc')}
              </p>
              <div className="flex flex-wrap gap-4">
                <button
                  type="button"
                  data-testid="transparency-methodology-link"
                  onClick={() => setViewMode('methodology')}
                  className="inline-flex items-center gap-1.5 text-xs font-mono text-primary hover:underline cursor-pointer"
                >
                  <span>{t('publicTransparency.methodologyCta')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('transparency')}
                  className="inline-flex items-center gap-1.5 text-xs font-mono text-primary hover:underline cursor-pointer"
                >
                  <Database className="w-3.5 h-3.5" />
                  <span>{t('publicTransparency.sourcesCta')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('open-data')}
                  className="inline-flex items-center gap-1.5 text-xs font-mono text-primary hover:underline cursor-pointer"
                >
                  <span>{t('publicTransparency.openDataCta')}</span>
                </button>
              </div>
            </section>
          </div>

          {/* 5. Open Funding Channels (Configurable Placeholders) */}
          <section
            data-testid="transparency-funding-section"
            className="p-6 rounded-xl bg-surface-container border border-outline-variant space-y-3"
          >
            <div className="flex items-center gap-2">
              <HeartHandshake className="w-5 h-5 text-primary" />
              <h2 className="font-headline text-lg font-bold text-on-surface">
                {t('publicTransparency.fundingTitle')}
              </h2>
            </div>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              {t('publicTransparency.fundingDesc')}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {config.fundingLinks.map((link) => (
                <div
                  key={link.id}
                  className="p-3 rounded-lg bg-surface-container-low border border-outline-variant flex items-center justify-between gap-2 text-xs"
                >
                  <span className="font-semibold text-on-surface">{link.platform}</span>
                  {link.isPlaceholder || !link.url ? (
                    <span className="px-2 py-0.5 rounded bg-surface-container-highest border border-outline-variant font-mono text-[11px] text-outline">
                      {t('publicTransparency.fundingPlaceholderBadge')}
                    </span>
                  ) : (
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-primary hover:underline"
                    >
                      <span>{t('publicTransparency.fundingOpenLink')}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>

      <Footer onOpenMap={() => setViewMode('map')} />
    </div>
  );
}
