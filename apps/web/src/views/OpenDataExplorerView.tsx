import { useEffect, useMemo, useRef, useState } from 'react';
import {
  OPEN_DATA_DEFAULT_COLUMNS,
  serializeOpenDataToCsv,
  serializeOpenDataToJson,
  type OpenDataColumnAttribution,
  type ParquetManifest,
} from '@openbarrio/core';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Filter,
  Map as MapIcon,
  Play,
} from 'lucide-react';
import { Header } from '../components/landing/Header';
import { Footer } from '../components/landing/Footer';
import { SeoHead } from '../components/common/SeoHead';
import {
  fetchParquetManifest,
  initDuckDbSession,
  resolveParquetBaseUrl,
  type DuckDbSession,
  type OpenDataRow,
  type OpenDataSortField,
} from '../services/duckdb-client';
import { useWorkspaceStore } from '../store/workspace.store';
import { useTranslation } from '../i18n';

function triggerTextDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function OpenDataExplorerView() {
  const { language, t } = useTranslation();
  const setViewMode = useWorkspaceStore((s) => s.setViewMode);

  const baseUrl = useMemo(() => resolveParquetBaseUrl(), []);
  const sessionRef = useRef<DuckDbSession | null>(null);

  const [manifest, setManifest] = useState<ParquetManifest | null>(null);
  const [manifestLoading, setManifestLoading] = useState<boolean>(true);
  const [manifestError, setManifestError] = useState<boolean>(false);

  const [selectedDatasetId, setSelectedDatasetId] = useState<string>('municipalities-summary');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [sortBy, setSortBy] = useState<OpenDataSortField>('avg_net_income_eur');
  const [sortDir, setSortDir] = useState<'ASC' | 'DESC'>('DESC');

  const [engineReady, setEngineReady] = useState<boolean>(false);
  const [queryLoading, setQueryLoading] = useState<boolean>(false);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [rows, setRows] = useState<OpenDataRow[]>([]);

  useEffect(() => {
    let cancelled = false;
    setManifestLoading(true);
    fetchParquetManifest(baseUrl)
      .then((loaded) => {
        if (!cancelled) {
          setManifest(loaded);
          setManifestError(false);
          if (loaded.datasets.length > 0) {
            setSelectedDatasetId(loaded.datasets[0].id);
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setManifestError(true);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setManifestLoading(false);
        }
      });

    return () => {
      cancelled = true;
      if (sessionRef.current) {
        void sessionRef.current.close();
        sessionRef.current = null;
      }
    };
  }, [baseUrl]);

  const activeDataset = useMemo(() => {
    if (!manifest || manifest.datasets.length === 0) return null;
    return manifest.datasets.find((d) => d.id === selectedDatasetId) ?? manifest.datasets[0];
  }, [manifest, selectedDatasetId]);

  const activeColumns: OpenDataColumnAttribution[] = useMemo(() => {
    if (activeDataset && activeDataset.columns.length > 0) {
      return activeDataset.columns;
    }
    return OPEN_DATA_DEFAULT_COLUMNS;
  }, [activeDataset]);

  const activeParquetUrl = useMemo(() => {
    if (!activeDataset) return null;
    return `${baseUrl}/${activeDataset.path.replace(/^\//, '')}`;
  }, [activeDataset, baseUrl]);

  const handleRunQuery = async () => {
    if (!activeParquetUrl) return;
    setQueryError(null);
    setQueryLoading(true);
    try {
      if (!sessionRef.current) {
        sessionRef.current = await initDuckDbSession();
        setEngineReady(true);
      }
      const provinceCode =
        activeDataset?.scope === 'province' && activeDataset.code ? activeDataset.code : undefined;
      const result = await sessionRef.current.queryParquet(activeParquetUrl, {
        provinceCode,
        search: searchTerm,
        sortBy,
        sortDir,
        limit: 100,
      });
      setRows(result);
    } catch {
      setQueryError(t('openData.queryError'));
    } finally {
      setQueryLoading(false);
    }
  };

  const handleDownloadCsv = () => {
    const csv = serializeOpenDataToCsv(
      rows as unknown as Array<Record<string, unknown>>,
      activeColumns
    );
    triggerTextDownload(
      `openbarrio-${activeDataset?.id || 'dataset'}.csv`,
      csv,
      'text/csv;charset=utf-8'
    );
  };

  const handleDownloadJson = () => {
    const json = serializeOpenDataToJson(
      rows as unknown as Array<Record<string, unknown>>,
      activeColumns,
      {
        datasetId: activeDataset?.id || 'openbarrio-dataset',
        exportedAt: new Date().toISOString(),
      }
    );
    triggerTextDownload(
      `openbarrio-${activeDataset?.id || 'dataset'}.json`,
      json,
      'application/json;charset=utf-8'
    );
  };

  return (
    <div className="min-h-screen min-h-[100dvh] flex flex-col bg-background text-on-surface">
      <Header onOpenMap={() => setViewMode('map')} />

      <SeoHead
        viewMode="open-data"
        lang={language}
        title={t('openData.seoTitle')}
        description={t('openData.seoDescription')}
      />

      <main className="flex-1 flex flex-col items-center py-10 px-space-md sm:px-space-lg lg:px-space-xl">
        <div className="w-full max-w-7xl space-y-8">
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
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/30 text-primary font-mono text-xs font-medium">
              <Database className="w-4 h-4" />
              <span>{t('openData.badge')}</span>
            </div>
            <h1 className="font-headline text-3xl sm:text-4xl font-bold text-on-surface">
              {t('openData.title')}
            </h1>
            <p className="font-body text-sm sm:text-base text-on-surface-variant max-w-4xl leading-relaxed">
              {t('openData.subtitle')}
            </p>
            <p className="text-xs font-mono text-on-surface-variant">
              {t('openData.duckdbLazyNote')}
            </p>
          </section>

          {/* Manifest Unavailable State */}
          {!manifestLoading && manifestError && (
            <div
              data-testid="open-data-unavailable"
              className="p-6 rounded-xl bg-surface-container border border-amber-500/40 text-xs space-y-2"
            >
              <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{t('openData.unavailableTitle')}</span>
              </div>
              <p className="text-on-surface-variant leading-relaxed">
                {t('openData.unavailableDesc')}
              </p>
            </div>
          )}

          {/* Explorer Controls */}
          {manifest && activeDataset && (
            <section className="p-5 rounded-xl bg-surface-container border border-outline-variant space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant pb-3">
                <div className="flex items-center gap-2 text-sm font-bold text-on-surface">
                  <Filter className="w-4 h-4 text-primary" />
                  <span>{t('openData.controlsTitle')}</span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-on-surface-variant">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-primary" />
                    {t('openData.sourceDateLabel')}: {activeDataset.sourceDate}
                  </span>
                  <span>
                    {t('openData.sourceLabel')}: {activeDataset.source}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <label className="space-y-1 text-xs">
                  <span className="font-mono text-on-surface-variant block">
                    {t('openData.datasetSelectLabel')}
                  </span>
                  <select
                    data-testid="open-data-dataset-select"
                    value={selectedDatasetId}
                    onChange={(e) => setSelectedDatasetId(e.target.value)}
                    className="w-full px-3 py-2 rounded bg-surface-container-low border border-outline-variant text-xs text-on-surface"
                  >
                    {manifest.datasets.map((ds) => (
                      <option key={ds.id} value={ds.id}>
                        {ds.id} ({ds.rowCount})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 text-xs">
                  <span className="font-mono text-on-surface-variant block">
                    {t('openData.searchLabel')}
                  </span>
                  <input
                    data-testid="open-data-search-input"
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder={t('openData.searchPlaceholder')}
                    className="w-full px-3 py-2 rounded bg-surface-container-low border border-outline-variant text-xs text-on-surface"
                  />
                </label>

                <label className="space-y-1 text-xs">
                  <span className="font-mono text-on-surface-variant block">
                    {t('openData.sortLabel')}
                  </span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as OpenDataSortField)}
                    className="w-full px-3 py-2 rounded bg-surface-container-low border border-outline-variant text-xs text-on-surface"
                  >
                    <option value="avg_net_income_eur">{t('openData.colIncome')}</option>
                    <option value="vut_pct">{t('openData.colVutPct')}</option>
                    <option value="seismic_ab">{t('openData.colSeismicAb')}</option>
                    <option value="ftth_pct">{t('openData.colFtthPct')}</option>
                    <option value="municipality_name">{t('openData.colMunicipalityName')}</option>
                  </select>
                </label>

                <label className="space-y-1 text-xs">
                  <span className="font-mono text-on-surface-variant block">
                    {t('openData.orderLabel')}
                  </span>
                  <select
                    value={sortDir}
                    onChange={(e) => setSortDir(e.target.value as 'ASC' | 'DESC')}
                    className="w-full px-3 py-2 rounded bg-surface-container-low border border-outline-variant text-xs text-on-surface"
                  >
                    <option value="DESC">{t('openData.orderDesc')}</option>
                    <option value="ASC">{t('openData.orderAsc')}</option>
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  data-testid="open-data-run-btn"
                  disabled={queryLoading}
                  onClick={() => void handleRunQuery()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  <span>
                    {queryLoading
                      ? t('openData.runningQuery')
                      : engineReady
                        ? t('openData.runQueryBtn')
                        : t('openData.initAndQueryBtn')}
                  </span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="open-data-export-csv"
                    disabled={rows.length === 0}
                    onClick={handleDownloadCsv}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface-container-high border border-outline-variant hover:border-primary text-xs font-mono disabled:opacity-40 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{t('openData.downloadCsv')}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="open-data-export-json"
                    disabled={rows.length === 0}
                    onClick={handleDownloadJson}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface-container-high border border-outline-variant hover:border-primary text-xs font-mono disabled:opacity-40 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-sky-400" />
                    <span>{t('openData.downloadJson')}</span>
                  </button>
                  {activeParquetUrl && (
                    <a
                      data-testid="open-data-export-parquet"
                      href={activeParquetUrl}
                      download
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface-container-high border border-outline-variant hover:border-primary text-xs font-mono text-on-surface"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-primary" />
                      <span>{t('openData.downloadParquet')}</span>
                    </a>
                  )}
                </div>
              </div>

              {queryError && (
                <div className="p-3 rounded bg-red-500/10 border border-red-500/40 text-xs text-red-300">
                  {queryError}
                </div>
              )}

              {/* Results Table */}
              {rows.length > 0 && (
                <div className="overflow-x-auto border border-outline-variant rounded-lg">
                  <table
                    data-testid="open-data-results-table"
                    className="w-full text-left border-collapse text-xs"
                  >
                    <thead>
                      <tr className="bg-surface-container-high border-b border-outline-variant">
                        {activeColumns.map((col) => (
                          <th key={col.column} className="p-2.5 font-mono text-[11px]">
                            <div className="font-bold text-on-surface">{t(col.labelKey)}</div>
                            <div className="text-[10px] text-on-surface-variant font-normal">
                              {col.source} · {col.sourceDate}
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr
                          key={row.municipality_code}
                          className="border-b border-outline-variant/60 hover:bg-surface-container-low"
                        >
                          <td className="p-2.5 font-mono">{row.municipality_code}</td>
                          <td className="p-2.5 font-semibold">{row.municipality_name}</td>
                          <td className="p-2.5 font-mono">{row.province_code}</td>
                          <td className="p-2.5 font-mono">
                            {row.avg_net_income_eur !== null ? `${row.avg_net_income_eur} €` : '—'}
                          </td>
                          <td className="p-2.5 font-mono">
                            {row.vut_pct !== null ? `${row.vut_pct}%` : '—'}
                          </td>
                          <td className="p-2.5 font-mono">{row.radon_zone ?? '—'}</td>
                          <td className="p-2.5 font-mono">
                            {row.seismic_ab !== null ? `${row.seismic_ab}g` : '—'}
                          </td>
                          <td className="p-2.5 font-mono">
                            {row.serpavi_stressed === null
                              ? '—'
                              : row.serpavi_stressed
                                ? t('openData.yes')
                                : t('openData.no')}
                          </td>
                          <td className="p-2.5 font-mono">
                            {row.ftth_pct !== null ? `${row.ftth_pct}%` : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* Mandatory Per-Column Source & Date Provenance Table */}
          <section
            data-testid="open-data-attribution-table"
            className="p-5 rounded-xl bg-surface-container-low border border-outline-variant space-y-3"
          >
            <h2 className="font-headline text-base font-bold text-on-surface">
              {t('openData.attributionTitle')}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {activeColumns.map((col) => (
                <div
                  key={col.column}
                  className="p-3 rounded-lg bg-surface-container border border-outline-variant space-y-1 text-xs"
                >
                  <div className="font-semibold text-on-surface">{t(col.labelKey)}</div>
                  <div className="font-mono text-[11px] text-primary">{col.source}</div>
                  <div className="font-mono text-[11px] text-on-surface-variant">
                    {t('openData.sourceDateLabel')}: {col.sourceDate} · {col.license}
                  </div>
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
