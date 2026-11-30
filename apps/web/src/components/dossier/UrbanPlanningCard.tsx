import { Building2, Landmark, Scale } from 'lucide-react';
import type {
  LandClassification,
  LayerStatusInfo,
  OutOfOrdinanceStatus,
  UrbanPlanningData,
} from '@openbarrio/core';
import { useTranslation } from '../../i18n';
import { LayerStatusBadge } from '../common/LayerStatusBadge';

export interface UrbanPlanningCardProps {
  planning?: UrbanPlanningData;
  layerStatus?: LayerStatusInfo;
}

function getClassificationKey(classification: LandClassification): string {
  switch (classification) {
    case 'URBAN_CONSOLIDATED':
      return 'urbanPlanningCard.classifications.URBAN_CONSOLIDATED';
    case 'URBAN_UNCONSOLIDATED':
      return 'urbanPlanningCard.classifications.URBAN_UNCONSOLIDATED';
    case 'DEVELOPABLE':
      return 'urbanPlanningCard.classifications.DEVELOPABLE';
    case 'RUSTIC_PROTECTED':
      return 'urbanPlanningCard.classifications.NON_DEVELOPABLE_PROTECTED';
    case 'RUSTIC_COMMON':
      return 'urbanPlanningCard.classifications.NON_DEVELOPABLE_RURAL';
    default:
      return 'dossier.landClassificationSUC';
  }
}

function getOutOfOrdinanceKey(status: OutOfOrdinanceStatus): string {
  switch (status) {
    case 'OUT_OF_ORDINANCE':
      return 'urbanPlanningCard.outOfOrdinanceValues.OUT_OF_ORDINANCE';
    case 'PARTIAL':
      return 'urbanPlanningCard.outOfOrdinanceValues.PARTIAL';
    case 'CONFORMING':
    default:
      return 'urbanPlanningCard.outOfOrdinanceValues.CONFORMING';
  }
}

export function UrbanPlanningCard({ planning, layerStatus }: UrbanPlanningCardProps) {
  const { t } = useTranslation();
  const isOutOfCoverage = layerStatus?.status === 'out_of_coverage';
  const showOutOfPilot = isOutOfCoverage || (!planning && layerStatus?.status !== 'ok');

  return (
    <section
      data-testid="urban-planning-card"
      className="p-space-lg bg-surface border border-outline-variant/70 rounded-xl space-y-3 shadow-sm"
    >
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Landmark className="w-4 h-4 text-indigo-400 shrink-0" />
            <h3 className="font-title-md text-title-md text-on-surface font-semibold truncate">
              {t('urbanPlanningCard.title')}
            </h3>
          </div>
          <p className="text-[11px] text-on-surface-variant mt-0.5">
            {t('urbanPlanningCard.subtitle')}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {planning?.pilotRegion && !isOutOfCoverage && (
            <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
              {t('urbanPlanningCard.pilotBadge', { region: planning.pilotRegion })}
            </span>
          )}
          <LayerStatusBadge info={layerStatus} showOk />
        </div>
      </div>

      {showOutOfPilot ? (
        <div
          data-testid="urban-planning-out-of-pilot"
          className="p-3 rounded-lg bg-surface-container-low border border-outline-variant text-xs space-y-1.5"
        >
          <p className="font-semibold text-on-surface">
            {t('urbanPlanningCard.outOfPilotTitle')}
          </p>
          <p className="text-[11px] text-on-surface-variant leading-relaxed">
            {t('urbanPlanningCard.outOfPilotBody')}
          </p>
        </div>
      ) : planning ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <div className="p-2.5 rounded-lg bg-surface-container-low border border-outline-variant">
            <span className="text-[10px] font-mono text-outline uppercase block">
              {t('urbanPlanningCard.classificationLabel')}
            </span>
            <span className="font-semibold text-on-surface mt-0.5 block">
              {t(getClassificationKey(planning.landClassification))}
            </span>
            {planning.rawClassificationLabel && (
              <span className="text-[11px] text-on-surface-variant font-mono mt-0.5 block">
                {t('urbanPlanningCard.rawClassificationLabel')}: {planning.rawClassificationLabel}
              </span>
            )}
          </div>

          <div className="p-2.5 rounded-lg bg-surface-container-low border border-outline-variant">
            <span className="text-[10px] font-mono text-outline uppercase block">
              {t('urbanPlanningCard.ordinanceLabel')}
            </span>
            <span className="font-mono font-semibold text-on-surface mt-0.5 block">
              {planning.ordinanceLabel || planning.zoningCode || t('uncertainty.notAvailableShort')}
            </span>
            {(planning.sourceDataset || planning.sourceDate) && (
              <span className="text-[10px] text-outline font-mono mt-0.5 block">
                {planning.sourceDataset ? `${t('urbanPlanningCard.sourceLabel')}: ${planning.sourceDataset}` : ''}
                {planning.sourceDate ? ` · ${t('urbanPlanningCard.sourceDateLabel')}: ${planning.sourceDate}` : ''}
              </span>
            )}
          </div>

          {planning.outOfOrdinanceStatus !== undefined && planning.outOfOrdinanceStatus !== null && (
            <div
              data-testid="urban-planning-out-of-ordinance"
              className="sm:col-span-2 p-2.5 rounded-lg bg-surface-container-low border border-outline-variant flex items-center justify-between gap-2"
            >
              <span className="text-[11px] text-on-surface-variant flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-primary shrink-0" />
                <span>{t('urbanPlanningCard.outOfOrdinanceLabel')}</span>
              </span>
              <span
                className={`px-2 py-0.5 rounded font-mono text-[11px] font-semibold border ${
                  planning.outOfOrdinanceStatus === 'CONFORMING'
                    ? 'bg-primary/15 text-primary border-primary/40'
                    : 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                }`}
              >
                {t(getOutOfOrdinanceKey(planning.outOfOrdinanceStatus))}
              </span>
            </div>
          )}
        </div>
      ) : null}

      <div
        data-testid="urban-planning-statutory-notice"
        className="p-2.5 rounded-lg bg-surface-container border border-outline-variant/60 text-[11px] text-on-surface-variant leading-relaxed flex items-start gap-2"
      >
        <Scale className="w-3.5 h-3.5 text-indigo-400 shrink-0 mt-0.5" />
        <span>{t('urbanPlanningCard.statutoryNotice')}</span>
      </div>
    </section>
  );
}
