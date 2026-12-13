import { useEffect, useState } from 'react';
import type { MunicipalObservatoryMetric, MunicipalObservatoryRecord } from '@openbarrio/core';
import { ArrowLeft, Building2, Download, Search, Shield } from 'lucide-react';
import { Header } from '../components/landing/Header';
import { Footer } from '../components/landing/Footer';
import { SeoHead } from '../components/common/SeoHead';
import { apiClient } from '../services/api.client';
import { useWorkspaceStore } from '../store/workspace.store';
import { useTranslation } from '../i18n';

export function ObservatoryView() {
  const { language, t } = useTranslation();
  const setViewMode = useWorkspaceStore((s) => s.setViewMode);

  const [query, setQuery] = useState('');
  const [stressedOnly, setStressedOnly] = useState(false);
  const [items, setItems] = useState<MunicipalObservatoryRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiClient
      .getObservatoryMunicipalities({
        q: query.trim() || undefined,
        stressedOnly,
        limit: 50,
      })
      .then((res) => {
        if (active) {
          setItems(res.items);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setItems([]);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [query, stressedOnly]);

  const renderMetricValue = (metric: MunicipalObservatoryMetric) => {
    if (metric.status === 'suppressed_for_privacy') {
      return (
        <span className="inline-flex px-2 py-0.5 rounded bg-surface-container-high text-on-surface-variant text-[11px] font-mono">
          {t('observatory.statusSuppressedPrivacy')}
        </span>
      );
    }
    if (metric.status === 'out_of_coverage' || metric.value === null) {
      return (
        <span className="inline-flex px-2 py-0.5 rounded bg-surface-container-high text-outline text-[11px] font-mono">
          {t('observatory.statusOutOfCoverage')}
        </span>
      );
    }
    return (
      <span className="font-mono font-semibold text-on-surface">
        {metric.value}%
        {metric.sampleCount !== null ? (
          <span className="text-[11px] text-on-surface-variant ml-1">({metric.sampleCount})</span>
        ) : null}
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      <SeoHead
        viewMode="observatory"
        lang={language}
        title={t('observatory.seoTitle')}
        description={t('observatory.seoDescription')}
      />
      <Header />

      <main className="flex-1 max-w-6xl mx-auto w-full px-space-lg py-10 space-y-6">
        <button
          type="button"
          onClick={() => setViewMode('landing')}
          className="inline-flex items-center gap-1.5 text-xs font-mono text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{t('common.backToHome')}</span>
        </button>

        <section className="space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/30 text-primary text-xs font-mono">
            <Building2 className="w-3.5 h-3.5" />
            <span>{t('observatory.badge')}</span>
          </div>
          <h1 className="font-headline text-3xl md:text-4xl font-bold text-on-surface">
            {t('observatory.title')}
          </h1>
          <p className="font-body text-sm text-on-surface-variant max-w-3xl">
            {t('observatory.subtitle')}
          </p>
          <div className="p-3 rounded-xl bg-surface-container-low border border-outline-variant flex items-start gap-2.5 text-xs text-on-surface-variant">
            <Shield className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            <span>{t('observatory.aggregateNotice')}</span>
          </div>
        </section>

        <section className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-surface-container-low border border-outline-variant rounded-2xl p-4">
          <div className="flex flex-col sm:flex-row gap-3 flex-1">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('observatory.searchPlaceholder')}
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-surface border border-outline-variant text-sm text-on-surface focus:outline-none focus:border-primary"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-body text-on-surface cursor-pointer select-none px-2">
              <input
                type="checkbox"
                checked={stressedOnly}
                onChange={(e) => setStressedOnly(e.target.checked)}
                className="rounded border-outline-variant"
              />
              <span>{t('observatory.stressedOnlyLabel')}</span>
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            {(['csv', 'json', 'geojson'] as const).map((fmt) => (
              <a
                key={fmt}
                href={apiClient.getObservatoryExportUrl(fmt, {
                  q: query.trim() || undefined,
                  stressedOnly,
                })}
                download
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-surface-container-high border border-outline-variant hover:border-primary text-xs font-mono text-on-surface transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-primary" />
                <span>
                  {fmt === 'csv'
                    ? t('observatory.exportCsv')
                    : fmt === 'json'
                    ? t('observatory.exportJson')
                    : t('observatory.exportGeoJson')}
                </span>
              </a>
            ))}
          </div>
        </section>

        <section className="overflow-x-auto rounded-2xl border border-outline-variant bg-surface-container-low">
          {loading ? (
            <div className="p-8 text-center text-sm text-on-surface-variant font-mono">
              {t('common.loadingData')}
            </div>
          ) : items.length === 0 ? (
            <div className="p-8 text-center text-sm text-on-surface-variant">
              {t('observatory.emptyState')}
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-outline-variant bg-surface-container text-on-surface-variant font-mono">
                  <th className="p-3">{t('observatory.colMunicipality')}</th>
                  <th className="p-3">{t('observatory.colIteOverdue')}</th>
                  <th className="p-3">{t('observatory.colItePreventive')}</th>
                  <th className="p-3">{t('observatory.colSubstandard')}</th>
                  <th className="p-3">{t('observatory.colStressedZone')}</th>
                  <th className="p-3">{t('observatory.colSerpaviMedian')}</th>
                  <th className="p-3">{t('observatory.colCoverageDate')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/60">
                {items.map((item) => (
                  <tr key={item.municipalityCode} className="hover:bg-surface-container/50">
                    <td className="p-3">
                      <div className="font-semibold text-on-surface">{item.municipalityName}</div>
                      <div className="font-mono text-[11px] text-on-surface-variant">
                        {item.municipalityCode} · {item.provinceName}
                      </div>
                    </td>
                    <td className="p-3">{renderMetricValue(item.iteOverdueOrUnfavorable)}</td>
                    <td className="p-3">{renderMetricValue(item.itePreventiveAgeAlert)}</td>
                    <td className="p-3">{renderMetricValue(item.substandardHousingSignals)}</td>
                    <td className="p-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-[11px] font-mono ${
                          item.isStressedMarket
                            ? 'bg-amber-500/15 text-amber-300 border border-amber-500/40'
                            : 'bg-surface-container-high text-on-surface-variant'
                        }`}
                      >
                        {item.isStressedMarket ? t('observatory.stressedYes') : t('observatory.stressedNo')}
                      </span>
                    </td>
                    <td className="p-3 font-mono">
                      {item.serpaviMedianEurM2 !== null
                        ? `${item.serpaviMedianEurM2} ${t('common.eurPerM2Month')}`
                        : '—'}
                    </td>
                    <td className="p-3 font-mono text-[11px] text-on-surface-variant">
                      <div>
                        {t('observatory.coverageLabel', {
                          pct: item.iteOverdueOrUnfavorable.coveragePct,
                          date: item.iteOverdueOrUnfavorable.sourceDate,
                        })}
                      </div>
                      <div className="text-[10px] opacity-80">{item.iteOverdueOrUnfavorable.sourceName}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
