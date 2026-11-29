import React from 'react';
import { Building2, ArrowRight } from 'lucide-react';
import { useTranslation } from '../../i18n';
import { useWorkspaceStore } from '../../store/workspace.store';
import { usePwaStore } from '../../store/pwa.store';

interface FooterProps {
  onOpenMap?: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onOpenMap }) => {
  const { t } = useTranslation();
  const setViewMode = useWorkspaceStore((s) => s.setViewMode);
  const hasPendingUpdate = usePwaStore((s) => s.hasPendingUpdate);
  const applyPendingUpdate = usePwaStore((s) => s.applyPendingUpdate);
  const currentYear = new Date().getFullYear();

  return (
    <footer className="w-full bg-surface-container border-t border-outline-variant pt-12 pb-8 px-space-lg lg:px-space-xl">
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 pb-10 border-b border-outline-variant">
          {/* Brand Column */}
          <div className="lg:col-span-2">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-7 h-7 rounded bg-surface-container-high border border-outline-variant flex items-center justify-center text-primary">
                <Building2 className="w-4 h-4" />
              </div>
              <span className="font-headline text-lg font-bold text-primary tracking-tight">
                OpenBarrio
              </span>
            </div>
            <p className="font-body text-sm text-on-surface-variant max-w-sm mb-4 leading-relaxed">
              {t('footer.desc')}
            </p>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-surface-container-high border border-outline-variant font-mono text-xs text-on-surface-variant">
                {t('footer.badgeAporta')}
              </span>
              <span className="px-2 py-0.5 rounded bg-surface-container-high border border-outline-variant font-mono text-xs text-on-surface-variant">
                {t('footer.badgeDatosGob')}
              </span>
            </div>
          </div>

          {/* Sources Column */}
          <div>
            <h4 className="font-headline text-sm font-semibold text-on-surface mb-3">
              {t('footer.colSources')}
            </h4>
            <ul className="space-y-2 font-body text-xs text-on-surface-variant">
              <li>
                <a
                  className="hover:text-primary transition-colors"
                  href="https://www.sedecatastro.gob.es/"
                  rel="noreferrer"
                  target="_blank"
                >
                  {t('footer.linkCatastro')}
                </a>
              </li>
              <li>
                <a
                  className="hover:text-primary transition-colors"
                  href="https://www.ine.es/"
                  rel="noreferrer"
                  target="_blank"
                >
                  {t('footer.linkIne')}
                </a>
              </li>
              <li>
                <a
                  className="hover:text-primary transition-colors"
                  href="https://www.miteco.gob.es/"
                  rel="noreferrer"
                  target="_blank"
                >
                  {t('footer.linkSica')}
                </a>
              </li>
              <li>
                <a
                  className="hover:text-primary transition-colors"
                  href="https://www.miteco.gob.es/"
                  rel="noreferrer"
                  target="_blank"
                >
                  {t('footer.linkSnczi')}
                </a>
              </li>
              <li>
                <a
                  className="hover:text-primary transition-colors"
                  href="https://www.mivau.gob.es/"
                  rel="noreferrer"
                  target="_blank"
                >
                  {t('footer.linkMivau')}
                </a>
              </li>
              <li className="pt-2 border-t border-outline-variant/60 space-y-1.5">
                <button
                  type="button"
                  onClick={() => setViewMode('transparency')}
                  className="text-primary hover:underline font-mono text-[11px] font-semibold text-left cursor-pointer flex items-center gap-1"
                >
                  <span>{t('footer.linkSourcesMatrix')}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('sources-status')}
                  className="text-on-surface-variant hover:text-primary font-mono text-[11px] font-semibold text-left cursor-pointer flex items-center gap-1"
                >
                  <span>{t('sourcesStatus.navLabel')}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </li>
            </ul>
          </div>

          {/* Tools Column */}
          <div>
            <h4 className="font-headline text-sm font-semibold text-on-surface mb-3">
              {t('footer.colTools')}
            </h4>
            <ul className="space-y-2 font-body text-xs text-on-surface-variant">
              <li>
                <button
                  type="button"
                  onClick={onOpenMap}
                  className="hover:text-primary transition-colors text-left cursor-pointer"
                >
                  {t('footer.linkMap')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setViewMode('tool-surface' as any)}
                  className="hover:text-primary transition-colors text-left cursor-pointer"
                >
                  Comprobar Metros Catastro
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setViewMode('tool-rent' as any)}
                  className="hover:text-primary transition-colors text-left cursor-pointer"
                >
                  Calculadora Alquiler Legal
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setViewMode('tool-itp' as any)}
                  className="hover:text-primary transition-colors text-left cursor-pointer"
                >
                  Simulador ITP e IBI
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setViewMode('tool-nota-simple')}
                  className="hover:text-primary transition-colors text-left cursor-pointer"
                >
                  {t('nav.toolsNotaSimple')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setViewMode('municipios-directory' as any)}
                  className="hover:text-primary transition-colors text-left cursor-pointer"
                >
                  Directorio de Municipios
                </button>
              </li>
              <li>
                <a className="hover:text-primary transition-colors" href="#extension">
                  {t('footer.linkExtension')}
                </a>
              </li>
              <li>
                <a className="hover:text-primary transition-colors" href="#">
                  {t('footer.linkPdf')}
                </a>
              </li>
              <li>
                <a
                  className="hover:text-primary transition-colors"
                  href="https://github.com/alexagc/openbarrio/tree/main/apps/api"
                  rel="noreferrer"
                  target="_blank"
                >
                  {t('footer.linkApi')}
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setViewMode('open-data')}
                  className="hover:text-primary transition-colors text-left cursor-pointer"
                >
                  {t('footer.linkRaw')}
                </button>
              </li>
            </ul>
          </div>

          {/* Community Column */}
          <div>
            <h4 className="font-headline text-sm font-semibold text-on-surface mb-3">
              {t('footer.colCommunity')}
            </h4>
            <ul className="space-y-2 font-body text-xs text-on-surface-variant">
              <li>
                <a
                  className="hover:text-primary transition-colors"
                  href="https://github.com/alexagc/openbarrio"
                  rel="noreferrer"
                  target="_blank"
                >
                  {t('footer.linkGithub')}
                </a>
              </li>
              <li>
                <a className="hover:text-primary transition-colors" href="#">
                  {t('footer.linkMatrix')}
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setViewMode('methodology')}
                  className="hover:text-primary transition-colors text-left cursor-pointer"
                >
                  {t('footer.linkMethodology')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  data-testid="footer-privacy-link"
                  onClick={() => setViewMode('privacy')}
                  className="hover:text-primary transition-colors text-left cursor-pointer"
                >
                  {t('footer.linkPrivacy')}
                </button>
              </li>
              <li>
                <a
                  className="hover:text-primary transition-colors"
                  href="https://www.apache.org/licenses/LICENSE-2.0"
                  rel="noreferrer"
                  target="_blank"
                >
                  {t('footer.linkLicense')}
                </a>
              </li>
              <li>
                <button
                  type="button"
                  data-testid="footer-transparency-link"
                  onClick={() => setViewMode('public-transparency')}
                  className="hover:text-primary transition-colors text-left cursor-pointer"
                >
                  {t('footer.linkTransparency')}
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 font-mono text-xs text-outline">
          <div>{t('footer.copyright', { year: currentYear })}</div>
          <div className="flex items-center gap-3 flex-wrap">
            {hasPendingUpdate && (
              <button
                type="button"
                data-testid="footer-sw-update-btn"
                onClick={applyPendingUpdate}
                className="px-2.5 py-1 rounded bg-primary/15 border border-primary/40 text-primary hover:bg-primary/25 transition-colors cursor-pointer font-semibold"
              >
                {t('pwa.updateBtn')}
              </button>
            )}
            <span className="text-primary font-medium">{t('footer.spatialCoord')}</span>
            <span>·</span>
            <span>{t('footer.updateFrequency')}</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
