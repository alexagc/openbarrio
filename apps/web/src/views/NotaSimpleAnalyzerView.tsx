import { ArrowLeft, Map as MapIcon } from 'lucide-react';
import { Header } from '../components/landing/Header';
import { Footer } from '../components/landing/Footer';
import { SeoHead } from '../components/common/SeoHead';
import { NotaSimpleCard } from '../components/dossier/NotaSimpleCard';
import { useWorkspaceStore } from '../store/workspace.store';
import { useTranslation } from '../i18n';

export function NotaSimpleAnalyzerView() {
  const { language, t } = useTranslation();
  const setViewMode = useWorkspaceStore((s) => s.setViewMode);

  return (
    <div className="min-h-screen min-h-[100dvh] flex flex-col bg-background text-on-surface">
      <Header onOpenMap={() => setViewMode('map')} />

      <SeoHead
        viewMode="tool-nota-simple"
        lang={language}
        title={t('notaSimple.seoTitle')}
        description={t('notaSimple.seoDescription')}
      />

      <main className="flex-1 flex flex-col items-center py-10 px-space-md sm:px-space-lg lg:px-space-xl">
        <div className="w-full max-w-5xl space-y-6">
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

          <NotaSimpleCard />
        </div>
      </main>

      <Footer onOpenMap={() => setViewMode('map')} />
    </div>
  );
}
