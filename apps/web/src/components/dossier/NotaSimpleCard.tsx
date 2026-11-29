import React, { useMemo, useRef, useState } from 'react';
import {
  crossCheckNotaSimpleWithCatastro,
  isCadastralReference,
  type NotaSimpleExtraction,
} from '@openbarrio/core';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  FileSearch,
  FileWarning,
  Lock,
  Scale,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { analyzeNotaSimplePdfFile } from '../../services/nota-simple-pdf';
import { apiClient } from '../../services/api.client';
import { useTranslation } from '../../i18n';

export interface NotaSimpleCardProps {
  cadastralReference?: string;
  cadastralSurfaceM2?: number | null;
  compact?: boolean;
}

export const NotaSimpleCard: React.FC<NotaSimpleCardProps> = ({
  cadastralReference,
  cadastralSurfaceM2,
  compact = false,
}) => {
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [pageCount, setPageCount] = useState<number>(0);
  const [extraction, setExtraction] = useState<NotaSimpleExtraction | null>(null);

  // Optional standalone Catastro cross-check inputs (only typed RefCat is queried if requested)
  const [manualRefcat, setManualRefcat] = useState<string>(cadastralReference ?? '');
  const [manualCatSurface, setManualCatSurface] = useState<string>(
    cadastralSurfaceM2 && cadastralSurfaceM2 > 0 ? String(cadastralSurfaceM2) : ''
  );
  const [isFetchingCatastro, setIsFetchingCatastro] = useState(false);
  const [catastroLookupError, setCatastroLookupError] = useState(false);

  const effectiveCatRef = cadastralReference ?? (manualRefcat.trim() || undefined);
  const effectiveCatSurface = useMemo(() => {
    if (typeof cadastralSurfaceM2 === 'number' && cadastralSurfaceM2 > 0) {
      return cadastralSurfaceM2;
    }
    const parsed = Number.parseFloat(manualCatSurface);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }, [cadastralSurfaceM2, manualCatSurface]);

  const crossCheck = useMemo(() => {
    if (!extraction) return null;
    return crossCheckNotaSimpleWithCatastro(extraction, {
      cadastralReference: effectiveCatRef,
      builtSurfaceM2: effectiveCatSurface,
    });
  }, [extraction, effectiveCatRef, effectiveCatSurface]);

  const handleFileSelected = async (file: File | null | undefined) => {
    if (!file) return;
    setErrorCode(null);
    setIsAnalyzing(true);
    setFileName(file.name);
    try {
      const result = await analyzeNotaSimplePdfFile(file);
      setExtraction(result.extraction);
      setPageCount(result.pageCount);
      if (!cadastralReference && result.extraction.cadastralReference.value && !manualRefcat) {
        setManualRefcat(result.extraction.cadastralReference.value);
      }
    } catch (err) {
      const code = err instanceof Error ? err.message : 'PARSE_FAILED';
      setErrorCode(code);
      setExtraction(null);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleClearMemory = () => {
    setExtraction(null);
    setFileName(null);
    setPageCount(0);
    setErrorCode(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleLookupCatastro = async () => {
    const cleanRef = manualRefcat.trim().toUpperCase();
    if (!isCadastralReference(cleanRef)) {
      setCatastroLookupError(true);
      return;
    }
    setCatastroLookupError(false);
    setIsFetchingCatastro(true);
    try {
      const report = await apiClient.auditByCadastralReference(cleanRef);
      if (report.property.building.builtSurfaceM2 > 0) {
        setManualCatSurface(String(report.property.building.builtSurfaceM2));
      }
    } catch {
      setCatastroLookupError(true);
    } finally {
      setIsFetchingCatastro(false);
    }
  };

  const renderMissingBadge = () => (
    <span className="inline-flex items-center px-2 py-0.5 rounded bg-surface-container-highest border border-outline-variant text-[11px] font-mono text-outline">
      {t('notaSimple.notExtracted')}
    </span>
  );

  return (
    <section
      data-testid="nota-simple-card"
      className={`rounded-xl bg-surface-container border border-outline-variant ${compact ? 'p-4' : 'p-6'} space-y-4`}
    >
      {/* Header & Local-Only Guarantee */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-mono text-[11px] font-semibold mb-2">
            <Lock className="w-3.5 h-3.5" />
            <span>{t('notaSimple.localBadge')}</span>
          </div>
          <h3 className="font-headline text-base sm:text-lg font-bold text-on-surface flex items-center gap-2">
            <FileSearch className="w-5 h-5 text-primary shrink-0" />
            <span>{t('notaSimple.title')}</span>
          </h3>
          <p className="text-xs text-on-surface-variant mt-1 max-w-2xl">
            {t('notaSimple.subtitle')}
          </p>
        </div>

        {extraction && (
          <button
            type="button"
            data-testid="nota-simple-clear-btn"
            onClick={handleClearMemory}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant hover:border-red-400/60 text-xs font-mono text-on-surface-variant hover:text-red-300 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t('notaSimple.clearMemory')}</span>
          </button>
        )}
      </div>

      {/* Mandatory Legal Disclaimer */}
      <div
        data-testid="nota-simple-legal-disclaimer"
        role="note"
        className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2.5"
      >
        <Scale className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-amber-300">{t('notaSimple.legalTitle')}</p>
          <p className="leading-relaxed text-amber-100/90">{t('notaSimple.legalBody')}</p>
        </div>
      </div>

      {/* Upload Dropzone */}
      <div className="p-4 rounded-xl border border-dashed border-outline-variant bg-surface-container-low flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="space-y-1 text-center sm:text-left">
          <p className="text-xs font-semibold text-on-surface">
            {fileName ? `${fileName} (${pageCount} p.)` : t('notaSimple.uploadPrompt')}
          </p>
          <p className="text-[11px] font-mono text-on-surface-variant">
            {t('notaSimple.privacyZeroUpload')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            data-testid="nota-simple-file-input"
            type="file"
            accept="application/pdf,.pdf"
            onChange={(e) => void handleFileSelected(e.target.files?.[0])}
            className="hidden"
          />
          <button
            type="button"
            data-testid="nota-simple-upload-btn"
            disabled={isAnalyzing}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>{isAnalyzing ? t('notaSimple.analyzing') : t('notaSimple.selectPdfBtn')}</span>
          </button>
        </div>
      </div>

      {/* Standalone optional Catastro cross-check input */}
      {!cadastralReference && (
        <div className="p-3 rounded-lg bg-surface-container-low border border-outline-variant space-y-2">
          <div className="text-xs font-semibold text-on-surface">
            {t('notaSimple.optionalCrossCheckTitle')}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={manualRefcat}
              onChange={(e) => setManualRefcat(e.target.value)}
              placeholder={t('notaSimple.refcatPlaceholder')}
              aria-label={t('notaSimple.refcatPlaceholder')}
              className="px-3 py-1.5 rounded bg-surface-container border border-outline-variant text-xs font-mono text-on-surface"
            />
            <input
              type="number"
              min="1"
              step="0.01"
              value={manualCatSurface}
              onChange={(e) => setManualCatSurface(e.target.value)}
              placeholder={t('notaSimple.cadastralSurfacePlaceholder')}
              aria-label={t('notaSimple.cadastralSurfacePlaceholder')}
              className="px-3 py-1.5 rounded bg-surface-container border border-outline-variant text-xs font-mono text-on-surface"
            />
            <button
              type="button"
              onClick={() => void handleLookupCatastro()}
              disabled={isFetchingCatastro || !manualRefcat.trim()}
              className="px-3 py-1.5 rounded bg-surface-container-high border border-outline-variant hover:border-primary text-xs font-semibold text-on-surface disabled:opacity-50 cursor-pointer"
            >
              {isFetchingCatastro ? t('hero.searching') : t('notaSimple.fetchCatastroBtn')}
            </button>
          </div>
          {catastroLookupError && (
            <p className="text-[11px] text-amber-400 font-mono">
              {t('notaSimple.catastroLookupError')}
            </p>
          )}
        </div>
      )}

      {/* Parse Error Banner */}
      {errorCode && (
        <div
          data-testid="nota-simple-error"
          className="p-3 rounded-lg bg-red-500/10 border border-red-500/40 text-xs text-red-300 flex items-center gap-2"
        >
          <AlertOctagon className="w-4 h-4 shrink-0" />
          <span>
            {errorCode === 'INVALID_PDF_HEADER'
              ? t('notaSimple.errorInvalidPdf')
              : errorCode === 'INVALID_FILE_SIZE'
                ? t('notaSimple.errorFileSize')
                : t('notaSimple.errorGeneric')}
          </span>
        </div>
      )}

      {/* Extraction Output */}
      {extraction && (
        <div data-testid="nota-simple-results" className="space-y-4">
          {extraction.isScannedOrEmptyText && (
            <div
              data-testid="nota-simple-scanned-warning"
              className="p-3 rounded-lg bg-amber-500/15 border border-amber-500/40 text-xs text-amber-200 flex items-start gap-2"
            >
              <FileWarning className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>{t('notaSimple.scannedPdfWarning')}</span>
            </div>
          )}

          {extraction.warnings.includes('stale_nota_simple') && (
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{t('notaSimple.staleWarning')}</span>
            </div>
          )}

          {/* Key Extracted Fields Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3 rounded-lg bg-surface-container-low border border-outline-variant space-y-1">
              <div className="text-[11px] font-mono text-on-surface-variant">
                {t('notaSimple.fieldCru')}
              </div>
              {extraction.cruIdufir.extracted && extraction.cruIdufir.value ? (
                <div className="text-xs font-mono font-bold text-on-surface break-all">
                  {extraction.cruIdufir.value}
                </div>
              ) : (
                renderMissingBadge()
              )}
            </div>

            <div className="p-3 rounded-lg bg-surface-container-low border border-outline-variant space-y-1">
              <div className="text-[11px] font-mono text-on-surface-variant">
                {t('notaSimple.fieldRefcat')}
              </div>
              {extraction.cadastralReference.extracted && extraction.cadastralReference.value ? (
                <div className="text-xs font-mono font-bold text-on-surface break-all">
                  {extraction.cadastralReference.value}
                </div>
              ) : (
                renderMissingBadge()
              )}
            </div>

            <div className="p-3 rounded-lg bg-surface-container-low border border-outline-variant space-y-1">
              <div className="text-[11px] font-mono text-on-surface-variant">
                {t('notaSimple.fieldSurface')}
              </div>
              {extraction.registeredSurfaceM2.extracted &&
              extraction.registeredSurfaceM2.value !== null ? (
                <div className="text-sm font-mono font-bold text-on-surface">
                  {extraction.registeredSurfaceM2.value} m²
                </div>
              ) : (
                renderMissingBadge()
              )}
            </div>

            <div className="p-3 rounded-lg bg-surface-container-low border border-outline-variant space-y-1">
              <div className="text-[11px] font-mono text-on-surface-variant">
                {t('notaSimple.fieldIssueDate')}
              </div>
              {extraction.issueDate.extracted && extraction.issueDate.value ? (
                <div className="text-xs font-mono font-bold text-on-surface">
                  {extraction.issueDate.value}
                </div>
              ) : (
                renderMissingBadge()
              )}
            </div>
          </div>

          {/* Ownership Summary (strictly in-memory) */}
          <div className="p-3 rounded-lg bg-surface-container-low border border-outline-variant space-y-1">
            <div className="text-[11px] font-mono text-on-surface-variant flex items-center justify-between">
              <span>{t('notaSimple.fieldOwnership')}</span>
              <span className="text-emerald-400">{t('notaSimple.inMemoryOnly')}</span>
            </div>
            {extraction.ownershipSummary.extracted && extraction.ownershipSummary.value ? (
              <p className="text-xs text-on-surface leading-relaxed">
                {extraction.ownershipSummary.value}
              </p>
            ) : (
              renderMissingBadge()
            )}
          </div>

          {/* Catastro Cross-Check Summary */}
          {crossCheck && (
            <div
              data-testid="nota-simple-crosscheck"
              className={`p-3 rounded-lg border text-xs space-y-1.5 ${
                crossCheck.surfaceDiscrepancyAlert || crossCheck.cadastralReferenceMatch === 'mismatch'
                  ? 'bg-red-500/10 border-red-500/40 text-red-200'
                  : 'bg-surface-container-low border-outline-variant text-on-surface'
              }`}
            >
              <div className="font-semibold flex items-center gap-2">
                {crossCheck.surfaceDiscrepancyAlert ||
                crossCheck.cadastralReferenceMatch === 'mismatch' ? (
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                )}
                <span>{t('notaSimple.crossCheckTitle')}</span>
              </div>
              <div className="flex flex-wrap gap-4 font-mono text-[11px]">
                <span>
                  {t('notaSimple.refMatchLabel')}:{' '}
                  <strong>{t(`notaSimple.refMatch.${crossCheck.cadastralReferenceMatch}`)}</strong>
                </span>
                {crossCheck.surfaceDiffPct !== null && (
                  <span>
                    {t('notaSimple.surfaceDiffLabel', {
                      pct: crossCheck.surfaceDiffPct,
                    })}
                  </span>
                )}
              </div>
              {crossCheck.surfaceDiscrepancyAlert && (
                <p className="text-red-300 font-semibold">
                  {t('notaSimple.surfaceAlert15', {
                    reg: crossCheck.registeredSurfaceM2 ?? '?',
                    cat: crossCheck.cadastralSurfaceM2 ?? '?',
                  })}
                </p>
              )}
            </div>
          )}

          {/* Encumbrances / Cargas */}
          <div
            data-testid="nota-simple-encumbrances"
            className="p-3 rounded-lg bg-surface-container-low border border-outline-variant space-y-2"
          >
            <div className="text-xs font-semibold text-on-surface flex items-center justify-between">
              <span>{t('notaSimple.encumbrancesTitle')}</span>
              <span className="font-mono text-[11px] text-on-surface-variant">
                {extraction.encumbrances.length}
              </span>
            </div>

            {extraction.encumbrances.length > 0 ? (
              <ul className="space-y-2">
                {extraction.encumbrances.map((enc, idx) => (
                  <li
                    key={`${enc.category}-${idx}`}
                    className="p-2.5 rounded bg-amber-500/10 border border-amber-500/30 text-xs space-y-1"
                  >
                    <div className="font-semibold text-amber-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{t(`notaSimple.encumbranceCategory.${enc.category}`)}</span>
                    </div>
                    <p className="text-[11px] font-mono text-on-surface-variant leading-relaxed">
                      {enc.excerpt}
                    </p>
                  </li>
                ))}
              </ul>
            ) : extraction.noEncumbrancesDeclared ? (
              <div className="flex items-center gap-2 text-xs text-emerald-400">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{t('notaSimple.noEncumbrancesDeclared')}</span>
              </div>
            ) : (
              <p className="text-xs text-on-surface-variant">
                {t('notaSimple.noEncumbrancesExtracted')}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
