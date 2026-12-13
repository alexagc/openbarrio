import { useState } from 'react';
import type { CopilotExplainResponse, CopilotLanguage } from '@openbarrio/core';
import { AlertCircle, Bot, Send, ShieldAlert } from 'lucide-react';
import { apiClient, ApiError } from '../../services/api.client';
import { useTranslation } from '../../i18n';

interface CopilotPanelProps {
  refcat: string;
}

export function CopilotPanel({ refcat }: CopilotPanelProps) {
  const { language, t } = useTranslation();
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [disabled, setDisabled] = useState(false);
  const [response, setResponse] = useState<CopilotExplainResponse | null>(null);
  const [selectedFactId, setSelectedFactId] = useState<string | null>(null);

  const askCopilot = async (q: string) => {
    const clean = q.trim();
    if (clean.length < 3) return;
    setLoading(true);
    setSelectedFactId(null);
    try {
      const res = await apiClient.explainDossierWithCopilot({
        refcat,
        question: clean,
        lang: language as CopilotLanguage,
      });
      setResponse(res);
      setDisabled(false);
    } catch (err) {
      if (err instanceof ApiError && err.status === 503) {
        setDisabled(true);
      }
      setResponse(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      data-testid="copilot-panel"
      className="mx-space-lg p-4 rounded-2xl bg-surface-container-low border border-outline-variant space-y-3"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4 text-sky-400" />
          <h3 className="text-sm font-bold text-on-surface">{t('copilot.title')}</h3>
        </div>
        <span className="px-2 py-0.5 rounded-full bg-sky-500/10 border border-sky-500/30 text-[10px] font-mono text-sky-300">
          {t('copilot.badge')}
        </span>
      </div>

      {/* Mandatory visible 5-language non-advice disclaimer */}
      <div
        data-testid="copilot-disclaimer"
        className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 flex items-start gap-2"
      >
        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <span>{t('copilot.disclaimer')}</span>
      </div>

      {disabled ? (
        <div
          data-testid="copilot-disabled-notice"
          className="p-3 rounded-xl bg-surface border border-outline-variant text-xs text-on-surface-variant flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 text-outline shrink-0 mt-0.5" />
          <span>{t('copilot.disabledNotice')}</span>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {[t('copilot.presetSummary'), t('copilot.presetRisks'), t('copilot.presetRent')].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setQuestion(preset);
                  void askCopilot(preset);
                }}
                className="px-2.5 py-1 rounded-lg bg-surface border border-outline-variant hover:border-primary text-[11px] text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
              >
                {preset}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void askCopilot(question);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={t('copilot.placeholder')}
              className="flex-1 px-3 py-2 rounded-lg bg-surface border border-outline-variant text-xs text-on-surface focus:outline-none focus:border-primary"
            />
            <button
              type="submit"
              disabled={loading || question.trim().length < 3}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{t('copilot.askBtn')}</span>
            </button>
          </form>

          {loading ? (
            <div className="text-xs font-mono text-on-surface-variant">{t('copilot.loading')}</div>
          ) : null}

          {response ? (
            <div data-testid="copilot-answer-box" className="p-3 rounded-xl bg-surface border border-outline-variant space-y-2">
              <p className="text-xs text-on-surface leading-relaxed">{response.answer}</p>

              {response.cached ? (
                <div className="text-[10px] font-mono text-emerald-300">{t('copilot.cachedBadge')}</div>
              ) : null}

              {response.factsUsed.length > 0 ? (
                <div className="pt-2 border-t border-outline-variant/60 space-y-1.5">
                  <div className="text-[10px] font-mono uppercase text-on-surface-variant">
                    {t('copilot.citationsTitle')}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {response.factsUsed.map((fact) => (
                      <button
                        key={fact.id}
                        type="button"
                        onClick={() => setSelectedFactId(selectedFactId === fact.id ? null : fact.id)}
                        className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/40 text-[11px] font-mono text-sky-300 cursor-pointer"
                      >
                        [{fact.id}] {fact.source}
                      </button>
                    ))}
                  </div>
                  {selectedFactId ? (
                    <div className="p-2 rounded bg-surface-container text-[11px] font-mono text-on-surface-variant">
                      {response.factsUsed.find((f) => f.id === selectedFactId)?.statement}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
