import { useEffect, useState } from 'react';
import type { VerifiedAgencyCard } from '@openbarrio/core';
import { ArrowLeft, CheckCircle2, Copy, ExternalLink, ShieldCheck, XCircle, MinusCircle } from 'lucide-react';
import { Header } from '../components/landing/Header';
import { Footer } from '../components/landing/Footer';
import { SeoHead } from '../components/common/SeoHead';
import { apiClient } from '../services/api.client';
import { useWorkspaceStore } from '../store/workspace.store';
import { useTranslation } from '../i18n';

interface VerifiedAgencyCardViewProps {
  refcat: string;
}

export function VerifiedAgencyCardView({ refcat }: VerifiedAgencyCardViewProps) {
  const { language, t } = useTranslation();
  const setViewMode = useWorkspaceStore((s) => s.setViewMode);
  const loadAuditByRefcat = useWorkspaceStore((s) => s.loadAuditByRefcat);

  const [declaredSurface, setDeclaredSurface] = useState<string>('');
  const [isRental, setIsRental] = useState<boolean>(false);
  const [disclosedSerpavi, setDisclosedSerpavi] = useState<boolean>(false);
  const [card, setCard] = useState<VerifiedAgencyCard | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);

  const fetchCard = () => {
    setLoading(true);
    const parsedSurf = declaredSurface.trim() ? Number(declaredSurface) : undefined;
    apiClient
      .getVerifiedAgencyCard(refcat, {
        declaredSurfaceM2: parsedSurf && Number.isFinite(parsedSurf) && parsedSurf > 0 ? parsedSurf : undefined,
        isRental,
        disclosedSerpaviRange: isRental ? disclosedSerpavi : undefined,
      })
      .then((res) => {
        setCard(res);
        setLoading(false);
      })
      .catch(() => {
        setCard(null);
        setLoading(false);
      });
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiClient
      .getVerifiedAgencyCard(refcat)
      .then((res) => {
        if (active) {
          setCard(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setCard(null);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [refcat]);

  const embedSnippet = `<script src="https://api.openbarrio.org/api/v1/widget/verified-card.js" defer referrerpolicy="no-referrer"></script>\n<openbarrio-verified-card refcat="${refcat}"${isRental ? ' is-rental="true"' : ''}${disclosedSerpavi ? ' disclosed-serpavi="true"' : ''}></openbarrio-verified-card>`;

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(embedSnippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      <SeoHead
        viewMode="verified-card"
        lang={language}
        refcat={refcat}
        title={t('verifiedCard.seoTitle')}
        description={t('verifiedCard.seoDescription')}
      />
      <Header />

      <main className="flex-1 max-w-4xl mx-auto w-full px-space-lg py-10 space-y-6">
        <button
          type="button"
          onClick={() => setViewMode('landing')}
          className="inline-flex items-center gap-1.5 text-xs font-mono text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{t('common.backToHome')}</span>
        </button>

        <section className="space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-mono">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{t('verifiedCard.badge')}</span>
          </div>
          <h1 className="font-headline text-3xl font-bold text-on-surface">{t('verifiedCard.title')}</h1>
          <p className="font-body text-sm text-on-surface-variant">{t('verifiedCard.subtitle')}</p>
          <p className="text-xs font-mono text-sky-300 bg-sky-500/10 border border-sky-500/30 rounded-xl p-3">
            {t('verifiedCard.nonPurchasableNotice')}
          </p>
        </section>

        <section className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant flex flex-wrap gap-4 items-end">
          <label className="flex flex-col gap-1 text-xs font-mono text-on-surface-variant">
            <span>{t('verifiedCard.declaredSurfaceLabel')}</span>
            <input
              type="number"
              min={1}
              value={declaredSurface}
              onChange={(e) => setDeclaredSurface(e.target.value)}
              className="px-3 py-2 rounded-lg bg-surface border border-outline-variant text-sm text-on-surface w-44"
            />
          </label>

          <label className="inline-flex items-center gap-2 text-xs text-on-surface pb-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isRental}
              onChange={(e) => setIsRental(e.target.checked)}
            />
            <span>{t('verifiedCard.isRentalLabel')}</span>
          </label>

          {isRental ? (
            <label className="inline-flex items-center gap-2 text-xs text-on-surface pb-2 cursor-pointer">
              <input
                type="checkbox"
                checked={disclosedSerpavi}
                onChange={(e) => setDisclosedSerpavi(e.target.checked)}
              />
              <span>{t('verifiedCard.disclosedSerpaviLabel')}</span>
            </label>
          ) : null}

          <button
            type="button"
            onClick={fetchCard}
            className="px-4 py-2 rounded-lg bg-primary text-on-primary font-semibold text-xs hover:opacity-90 cursor-pointer"
          >
            {t('verifiedCard.evaluateBtn')}
          </button>
        </section>

        {loading ? (
          <div className="p-8 text-center text-sm font-mono text-on-surface-variant">
            {t('common.loadingData')}
          </div>
        ) : card ? (
          <>
            <section className="p-6 rounded-2xl bg-surface-container-low border border-outline-variant space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-mono text-xs text-on-surface-variant">{card.refcat}</div>
                  <h2 className="text-lg font-bold text-on-surface">{card.officialSummary.address}</h2>
                </div>
                <span
                  data-testid="verified-seal-badge"
                  className={`px-3 py-1 rounded-full text-xs font-mono font-bold border ${
                    card.sealEarned
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                      : 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                  }`}
                >
                  {card.sealStatus === 'VERIFIED'
                    ? t('verifiedCard.sealVerified')
                    : card.sealStatus === 'INCOMPLETE'
                    ? t('verifiedCard.sealIncomplete')
                    : t('verifiedCard.sealDiscrepancy')}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-surface border border-outline-variant">
                  <div className="text-on-surface-variant">{t('verifiedCard.summarySurface')}</div>
                  <div className="font-mono font-bold text-sm">{card.officialSummary.surfaceAreaM2} m²</div>
                </div>
                <div className="p-3 rounded-xl bg-surface border border-outline-variant">
                  <div className="text-on-surface-variant">{t('verifiedCard.summaryScore')}</div>
                  <div className="font-mono font-bold text-sm">{card.officialSummary.barrioScore}/100</div>
                </div>
                <div className="p-3 rounded-xl bg-surface border border-outline-variant">
                  <div className="text-on-surface-variant">{t('verifiedCard.summaryCee')}</div>
                  <div className="font-mono font-bold text-sm">{card.officialSummary.ceeRating ?? '—'}</div>
                </div>
                <div className="p-3 rounded-xl bg-surface border border-outline-variant">
                  <div className="text-on-surface-variant">{t('verifiedCard.summaryIte')}</div>
                  <div className="font-mono font-bold text-sm">{card.officialSummary.iteStatus ?? '—'}</div>
                </div>
                <div className="p-3 rounded-xl bg-surface border border-outline-variant">
                  <div className="text-on-surface-variant">{t('verifiedCard.summaryStressed')}</div>
                  <div className="font-mono font-bold text-sm">
                    {card.officialSummary.isStressedMarket ? t('observatory.stressedYes') : t('observatory.stressedNo')}
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <h3 className="text-sm font-bold text-on-surface">{t('verifiedCard.criteriaTitle')}</h3>
                {card.criteria.map((c) => (
                  <div
                    key={c.id}
                    className="p-3 rounded-xl bg-surface border border-outline-variant flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="flex items-start gap-2.5">
                      {c.status === 'pass' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      ) : c.status === 'fail' ? (
                        <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      ) : (
                        <MinusCircle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <div className="font-semibold text-on-surface">{c.reason}</div>
                        <div className="text-[11px] font-mono text-on-surface-variant mt-0.5">
                          {c.legalReference}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-[11px] shrink-0">
                      {c.status === 'pass'
                        ? t('verifiedCard.statusPass')
                        : c.status === 'fail'
                        ? t('verifiedCard.statusFail')
                        : t('verifiedCard.statusNa')}
                    </span>
                  </div>
                ))}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => {
                    setViewMode('map');
                    loadAuditByRefcat(card.refcat);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-mono text-primary hover:underline cursor-pointer"
                >
                  <span>{t('verifiedCard.openFullDossier')}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            </section>

            <section className="p-5 rounded-2xl bg-surface-container-low border border-outline-variant space-y-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <h3 className="text-sm font-bold text-on-surface">{t('verifiedCard.embedTitle')}</h3>
                  <p className="text-xs text-on-surface-variant">{t('verifiedCard.embedDesc')}</p>
                </div>
                <button
                  type="button"
                  onClick={handleCopySnippet}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant text-xs font-mono cursor-pointer hover:border-primary"
                >
                  <Copy className="w-3.5 h-3.5 text-primary" />
                  <span>{copied ? t('verifiedCard.copiedLabel') : t('verifiedCard.copyEmbedBtn')}</span>
                </button>
              </div>
              <pre className="p-3 rounded-xl bg-surface border border-outline-variant text-[11px] font-mono overflow-x-auto text-sky-200">
                {embedSnippet}
              </pre>
            </section>
          </>
        ) : (
          <div className="p-8 text-center text-sm text-on-surface-variant">{t('common.notFoundDesc')}</div>
        )}
      </main>

      <Footer />
    </div>
  );
}
