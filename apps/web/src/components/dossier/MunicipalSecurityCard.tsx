import { BarChart3, Building2, Scale } from 'lucide-react';
import type { LayerStatusInfo, MunicipalSecurityData } from '@openbarrio/core';
import { useTranslation } from '../../i18n';

export interface MunicipalSecurityCardProps {
  security?: MunicipalSecurityData;
  layerStatus?: LayerStatusInfo;
}

/**
 * Neutral statistical citizen security context card (Ministerio del Interior SEC).
 * Uses strictly neutral slate/sky styling (never red/amber/green traffic lights)
 * and always pairs rates with multi-year trend, territorial benchmarks, and granularity limits.
 */
export function MunicipalSecurityCard({ security, layerStatus }: MunicipalSecurityCardProps) {
  const { t } = useTranslation();
  const isRuralRemainder = security?.granularity === 'provincial_rural_remainder';

  const statusText =
    layerStatus?.status === 'out_of_coverage'
      ? t('uncertainty.statusOutOfCoverage')
      : layerStatus?.status === 'stale'
      ? t('uncertainty.statusStale')
      : layerStatus?.status === 'unavailable'
      ? t('uncertainty.statusUnavailable')
      : t('uncertainty.statusOk');

  const maxBench = security
    ? Math.max(
        security.totalOffensesPer1000Hab,
        security.autonomousCommunityRatePer1000Hab,
        security.nationalRatePer1000Hab,
        1
      )
    : 1;

  const seriesMax = security && security.historicalSeries.length > 0
    ? Math.max(...security.historicalSeries.map((pt) => pt.totalOffensesPer1000Hab), 1)
    : 1;

  const formattedYoy = security
    ? `${security.yoyChangePct > 0 ? '+' : ''}${security.yoyChangePct.toFixed(1)}%`
    : '—';

  return (
    <section
      data-testid="municipal-security-card"
      className="p-space-lg bg-slate-900/50 border border-slate-700/80 rounded-xl space-y-3 shadow-sm text-slate-100"
    >
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-sky-400 shrink-0" />
            <h3 className="font-title-md text-title-md text-slate-100 font-semibold truncate">
              {t('securityCard.title')}
            </h3>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {t('securityCard.subtitle')}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-sky-500/15 text-sky-300 border border-sky-500/30">
            {t('securityCard.informativeBadge')}
          </span>
          <span
            data-testid="security-status-pill"
            className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-slate-300 border border-slate-600"
          >
            {statusText}
          </span>
        </div>
      </div>

      {!security ? (
        <div className="p-3 rounded-lg bg-slate-800/70 border border-slate-700 text-xs text-slate-300">
          {t('securityCard.unavailableBody')}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-300 bg-slate-800/60 border border-slate-700/70 rounded-lg px-3 py-2">
            <span className="flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>
                {isRuralRemainder
                  ? t('securityCard.granularityRuralRemainder')
                  : t('securityCard.granularityMunicipality')}
              </span>
            </span>
            <span className="text-slate-400">
              {t('securityCard.periodLabel')}: {security.periodLabel}
            </span>
          </div>

          {isRuralRemainder && (
            <div
              data-testid="security-rural-context-banner"
              className="p-2.5 rounded-lg bg-slate-800/80 border border-sky-500/30 text-[11px] text-slate-200 leading-relaxed"
            >
              {t('securityCard.ruralContextBanner')}
            </div>
          )}

          {/* Key Statistical Metrics (Strictly Neutral Slate/Sky) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="p-2.5 rounded-lg bg-slate-800/60 border border-slate-700">
              <span className="text-[10px] font-mono text-slate-400 uppercase block">
                {t('securityCard.totalOffensesPer1000')}
              </span>
              <span className="font-mono text-xl font-bold text-slate-100 mt-0.5 block">
                {security.totalOffensesPer1000Hab.toFixed(1)}
              </span>
              <span className="text-[10px] font-mono text-slate-400">
                {security.municipalityName} ({security.populationRef.toLocaleString('es-ES')} hab.)
              </span>
            </div>

            <div className="p-2.5 rounded-lg bg-slate-800/60 border border-slate-700">
              <span className="text-[10px] font-mono text-slate-400 uppercase block">
                {t('securityCard.homeBurglariesPer1000')}
              </span>
              <span className="font-mono text-xl font-bold text-sky-300 mt-0.5 block">
                {security.homeBurglariesPer1000Hab.toFixed(2)}
              </span>
              <span className="text-[10px] font-mono text-slate-400">SEC / {security.periodLabel}</span>
            </div>

            <div className="p-2.5 rounded-lg bg-slate-800/60 border border-slate-700">
              <span className="text-[10px] font-mono text-slate-400 uppercase block">
                {t('securityCard.yoyChangeLabel')}
              </span>
              <span className="font-mono text-xl font-bold text-slate-200 mt-0.5 block">
                {formattedYoy}
              </span>
              <span className="text-[10px] font-mono text-slate-400">
                {t('securityCard.populationLabel')}: {security.populationRef.toLocaleString('es-ES')}
              </span>
            </div>
          </div>

          {/* Temporal Trend */}
          {security.historicalSeries.length > 0 && (
            <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700/80 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-300">
                <BarChart3 className="w-3.5 h-3.5 text-sky-400" />
                <span>{t('securityCard.trendTitle')}</span>
              </div>
              <div className="flex items-end gap-2 h-14 pt-1">
                {security.historicalSeries.map((pt) => {
                  const pct = Math.max(12, Math.round((pt.totalOffensesPer1000Hab / seriesMax) * 100));
                  return (
                    <div key={pt.period} className="flex-1 flex flex-col items-center gap-1">
                      <span className="text-[9px] font-mono text-slate-300">
                        {pt.totalOffensesPer1000Hab.toFixed(1)}
                      </span>
                      <div className="w-full h-7 flex items-end">
                        <div
                          className="w-full rounded-t bg-sky-500/60 border-t border-sky-400"
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[9px] font-mono text-slate-400 truncate max-w-full">
                        {pt.period}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Territorial Comparison Benchmarks */}
          <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700/80 space-y-2 text-xs">
            <span className="text-[11px] font-mono text-slate-300 block">
              {t('securityCard.comparisonTitle')}
            </span>
            {[
              {
                label: `${t('securityCard.municipalityBar')} (${security.municipalityName})`,
                val: security.totalOffensesPer1000Hab,
                barClass: 'bg-sky-400',
              },
              {
                label: `${t('securityCard.ccaaBar')} (${security.autonomousCommunityName})`,
                val: security.autonomousCommunityRatePer1000Hab,
                barClass: 'bg-slate-400',
              },
              {
                label: t('securityCard.nationalBar'),
                val: security.nationalRatePer1000Hab,
                barClass: 'bg-slate-500',
              },
            ].map((row) => (
              <div key={row.label} className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-300 truncate pr-2">{row.label}</span>
                  <span className="font-mono text-slate-100 shrink-0">{row.val.toFixed(1)}</span>
                </div>
                <div className="w-full h-1.5 rounded bg-slate-700 overflow-hidden">
                  <div
                    className={`h-full rounded ${row.barClass}`}
                    style={{ width: `${Math.min(100, Math.round((row.val / maxBench) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <p className="text-[10px] font-mono text-slate-400">
        {t('securityCard.coverageSummary')}
      </p>

      <div
        data-testid="security-granularity-disclaimer"
        className="p-2.5 rounded-lg bg-slate-800/70 border border-slate-700 text-[11px] text-slate-300 leading-relaxed"
      >
        {t('securityCard.granularityDisclaimer')}
      </div>
    </section>
  );
}
