import { useEffect } from 'react';
import { LanguageProvider } from './i18n';
import { LandingView } from './views/LandingView';
import { GisWorkspaceView } from './views/GisWorkspaceView';
import { TransparencyView } from './views/TransparencyView';
import { PublicTransparencyView } from './views/PublicTransparencyView';
import { SourcesStatusView } from './views/SourcesStatusView';
import { MethodologyView } from './views/MethodologyView';
import { PrivacyView } from './views/PrivacyView';
import { SurfaceCheckerToolView } from './views/tools/SurfaceCheckerToolView';
import { RentLegalCalculatorToolView } from './views/tools/RentLegalCalculatorToolView';
import { ItpIbiSimulatorToolView } from './views/tools/ItpIbiSimulatorToolView';
import { NotaSimpleAnalyzerView } from './views/NotaSimpleAnalyzerView';
import { OpenDataExplorerView } from './views/OpenDataExplorerView';
import { ObservatoryView } from './views/ObservatoryView';
import { VerifiedAgencyCardView } from './views/VerifiedAgencyCardView';
import { MunicipalityView } from './views/municipality/MunicipalityView';
import { MunicipalitiesDirectoryView } from './views/municipality/MunicipalitiesDirectoryView';
import { UnitPickerModal } from './components/UnitPickerModal';
import { PropertyDuelModal } from './components/comparator/PropertyDuelModal';
import { CertifiedPdfReport } from './components/CertifiedPdfReport';
import { ChromeExtensionBanner } from './components/common/ChromeExtensionBanner';
import { ConsentBanner } from './components/common/ConsentBanner';
import { SwUpdateToast } from './components/common/SwUpdateToast';
import { useConsentStore } from './analytics';
import { usePwaStore } from './store/pwa.store';
import {
  useWorkspaceStore,
  useViewMode,
  useMunicipalitySlug,
  useVerifiedCardRefcat,
  useIsEmbed,
  useReport,
  useSelectedCoords,
  useIsUnitPickerOpen,
  useUnitsData,
  useIsLoadingUnits,
  useIsDuelOpen,
  useDuelCandidateB,
} from './store/workspace.store';
import { apiClient } from './services/api.client';

export function AppContent() {
  const viewMode = useViewMode();
  const municipalitySlug = useMunicipalitySlug();
  const verifiedCardRefcat = useVerifiedCardRefcat();
  const isEmbed = useIsEmbed();
  const report = useReport();
  const selectedCoords = useSelectedCoords();
  const isUnitPickerOpen = useIsUnitPickerOpen();
  const unitsData = useUnitsData();
  const isLoadingUnits = useIsLoadingUnits();
  const isDuelOpen = useIsDuelOpen();
  const duelCandidateB = useDuelCandidateB();

  const setViewMode = useWorkspaceStore((s) => s.setViewMode);
  const setActiveTab = useWorkspaceStore((s) => s.setActiveTab);
  const setIsUnitPickerOpen = useWorkspaceStore((s) => s.setIsUnitPickerOpen);
  const setIsDuelOpen = useWorkspaceStore((s) => s.setIsDuelOpen);
  const setDuelCandidateB = useWorkspaceStore((s) => s.setDuelCandidateB);
  const loadAuditByRefcat = useWorkspaceStore((s) => s.loadAuditByRefcat);
  const initFromUrl = useWorkspaceStore((s) => s.initFromUrl);
  const hydrateConsent = useConsentStore((s) => s.hydrateConsent);
  const isConsentBannerVisible = useConsentStore((s) => s.bannerVisible);
  const initPwaListeners = usePwaStore((s) => s.initPwaListeners);

  useEffect(() => {
    initFromUrl();
    hydrateConsent();
    return initPwaListeners();
  }, [initFromUrl, hydrateConsent, initPwaListeners]);

  // Scroll to top on route / view transition
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  }, [viewMode, municipalitySlug]);

  return (
    <>
      {viewMode === 'map' ? (
        <GisWorkspaceView />
      ) : viewMode === 'transparency' ? (
        <TransparencyView />
      ) : viewMode === 'public-transparency' ? (
        <PublicTransparencyView />
      ) : viewMode === 'sources-status' ? (
        <SourcesStatusView />
      ) : viewMode === 'methodology' ? (
        <MethodologyView />
      ) : viewMode === 'privacy' ? (
        <PrivacyView />
      ) : viewMode === 'tool-surface' ? (
        <SurfaceCheckerToolView isEmbed={Boolean(isEmbed)} />
      ) : viewMode === 'tool-rent' ? (
        <RentLegalCalculatorToolView isEmbed={Boolean(isEmbed)} />
      ) : viewMode === 'tool-itp' ? (
        <ItpIbiSimulatorToolView isEmbed={Boolean(isEmbed)} />
      ) : viewMode === 'tool-nota-simple' ? (
        <NotaSimpleAnalyzerView />
      ) : viewMode === 'open-data' ? (
        <OpenDataExplorerView />
      ) : viewMode === 'observatory' ? (
        <ObservatoryView />
      ) : viewMode === 'verified-card' ? (
        <VerifiedAgencyCardView refcat={verifiedCardRefcat || '9872023VH5797S0001WX'} />
      ) : viewMode === 'municipality' ? (
        <MunicipalityView slug={municipalitySlug || 'madrid'} />
      ) : viewMode === 'municipios-directory' ? (
        <MunicipalitiesDirectoryView />
      ) : (
        <LandingView />
      )}

      {/* Floating sticky extension banner only after GDPR banner is resolved (never overlaps) */}
      {!isEmbed && viewMode !== 'map' && !isConsentBannerVisible && (
        <ChromeExtensionBanner variant="sticky" />
      )}

      {/* Global Modals Connected to Zustand Store */}
      <UnitPickerModal
        isOpen={isUnitPickerOpen}
        onClose={() => setIsUnitPickerOpen(false)}
        unitsData={unitsData}
        isLoading={isLoadingUnits}
        currentRefcat={report?.property.cadastralReference}
        buildingAddress={
          report
            ? `${report.property.address.street} ${report.property.address.number}, ${report.property.address.municipality}`
            : undefined
        }
        onSelectUnit={(unit) => {
          setIsUnitPickerOpen(false);
          setViewMode('map');
          setActiveTab('dossier');
          loadAuditByRefcat(unit.cadastralReference, selectedCoords);
        }}
        onSelectBuilding={() => {
          setIsUnitPickerOpen(false);
          if (report) {
            setViewMode('map');
            setActiveTab('dossier');
            loadAuditByRefcat(report.property.cadastralReference.slice(0, 14), selectedCoords);
          }
        }}
        onCompareUnit={(unit) => {
          setIsUnitPickerOpen(false);
          setViewMode('map');
          setActiveTab('dossier');
          apiClient.auditByCadastralReference(unit.cadastralReference).then(setDuelCandidateB).catch(() => {});
          setIsDuelOpen(true);
        }}
      />

      {isDuelOpen && report && (
        <PropertyDuelModal
          reportA={report}
          reportB={duelCandidateB || undefined}
          isOpen={isDuelOpen}
          onClose={() => setIsDuelOpen(false)}
          onSelectCandidateB={(cand) => {
            if (typeof cand === 'string') {
              apiClient.auditByCadastralReference(cand).then(setDuelCandidateB).catch(() => {});
            } else {
              setDuelCandidateB(cand);
            }
          }}
        />
      )}

      {report && <CertifiedPdfReport report={report} />}

      {!isEmbed && <ConsentBanner />}
      {!isEmbed && <SwUpdateToast />}
    </>
  );
}

export function App() {
  return (
    <LanguageProvider>
      <AppContent />
    </LanguageProvider>
  );
}

export default App;
