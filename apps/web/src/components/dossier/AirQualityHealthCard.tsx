import { MapPin, Wind } from 'lucide-react';
import type { AirQualityCategory, AirQualityData, LayerStatusInfo } from '@openbarrio/core';
import { useTranslation } from '../../i18n';
import { LayerStatusBadge } from '../common/LayerStatusBadge';

export interface AirQualityHealthCardProps {
  airQuality?: AirQualityData;
  layerStatus?: LayerStatusInfo;
}

function getAqiCategoryStyle(category: AirQualityCategory): string {
  switch (category) {
    case 'GOOD':
      return 'bg-teal-500/15 text-teal-300 border-teal-500/40';
    case 'FAIR':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40';
    case 'MODERATE':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/40';
    case 'POOR':
    case 'VERY_POOR':
      return 'bg-rose-500/15 text-rose-300 border-rose-500/40';
    default:
      return 'bg-surface-container text-on-surface border-outline-variant';
  }
}

export function AirQualityHealthCard({ airQuality, layerStatus }: AirQualityHealthCardProps) {
  const { t } = useTranslation();
  const isOutOfCoverage = layerStatus?.status === 'out_of_coverage';
  const isCams = airQuality?.resolution === 'cams_grid_10km' || airQuality?.informativeOnly === true;

  return (
    <section
      data-testid="air-quality-health-card"
      className="p-space-lg bg-surface border border-outline-variant/70 rounded-xl space-y-3 shadow-sm"
    >
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Wind className="w-4 h-4 text-teal-400 shrink-0" />
            <h3 className="font-title-md text-title-md text-on-surface font-semibold truncate">
              {t('airQualityCard.title')}
            </h3>
          </div>
          <p className="text-[11px] text-on-surface-variant mt-0.5">
            {isCams ? t('airQualityCard.subtitleCams') : t('airQualityCard.subtitle')}
          </p>
        </div>

        <LayerStatusBadge info={layerStatus} showOk />
      </div>

      {airQuality && (
        <div
          data-testid="air-quality-resolution-badge"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-mono border ${
            isCams
              ? 'bg-surface-container-low border-outline-variant text-on-surface-variant'
              : 'bg-teal-500/10 border-teal-500/30 text-teal-300'
          }`}
        >
          <MapPin className="w-3.5 h-3.5 shrink-0" />
          <span>
            {isCams
              ? t('airQualityCard.resolutionCamsGrid')
              : t('airQualityCard.resolutionStation')}
          </span>
        </div>
      )}

      {!airQuality ? (
        <div
          data-testid="air-quality-missing-state"
          className="p-3 rounded-lg bg-surface-container-low border border-outline-variant text-xs space-y-1.5"
        >
          <p className="font-semibold text-on-surface">
            {isOutOfCoverage ? t('airQualityCard.outOfCoverageTitle') : t('uncertainty.statusUnavailable')}
          </p>
          <p className="text-[11px] text-on-surface-variant leading-relaxed">
            {isOutOfCoverage ? t('airQualityCard.outOfCoverageBody') : t('airQualityCard.unavailableBody')}
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="p-2.5 rounded-lg bg-surface-container-low border border-outline-variant">
              <span className="text-[10px] font-mono text-outline uppercase block">
                {t('airQualityCard.aqiLabel')}
              </span>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="font-mono text-xl font-bold text-on-surface">
                  {Math.round(airQuality.aqiIndex)}
                </span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-mono border ${getAqiCategoryStyle(airQuality.category)}`}>
                  {t(`airQualityCard.categories.${airQuality.category}`)}
                </span>
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-surface-container-low border border-outline-variant">
              <span className="text-[10px] font-mono text-outline uppercase block">
                {isCams ? t('airQualityCard.cellLabel') : t('airQualityCard.stationLabel')}
              </span>
              <span className="font-semibold text-on-surface mt-0.5 block truncate" title={airQuality.stationName}>
                {airQuality.stationName}
              </span>
              {airQuality.stationDistanceMeters !== undefined && (
                <span className="text-[10px] font-mono text-teal-300">
                  {t('airQualityCard.distanceKmLabel')}: {(airQuality.stationDistanceMeters / 1000).toFixed(1)} km
                </span>
              )}
            </div>

            <div className="p-2.5 rounded-lg bg-surface-container-low border border-outline-variant">
              <span className="text-[10px] font-mono text-outline uppercase block">
                {t('airQualityCard.sourceDateLabel')}
              </span>
              <span className="font-mono font-semibold text-on-surface mt-0.5 block">
                {airQuality.sourceDate || t('uncertainty.notAvailableShort')}
              </span>
              {airQuality.stationCode && (
                <span className="text-[10px] font-mono text-outline">{airQuality.stationCode}</span>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-[10px] font-mono text-outline uppercase block">
              {t('airQualityCard.pollutantsTitle')}
            </span>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 text-xs font-mono">
              {[
                { label: t('airQualityCard.no2Label'), value: airQuality.no2MicrogramsM3 },
                { label: t('airQualityCard.pm25Label'), value: airQuality.pm25MicrogramsM3 },
                { label: t('airQualityCard.pm10Label'), value: airQuality.pm10MicrogramsM3 },
                { label: t('airQualityCard.o3Label'), value: airQuality.o3MicrogramsM3 },
                { label: t('airQualityCard.so2Label'), value: airQuality.so2MicrogramsM3 },
              ]
                .filter((item) => item.value !== undefined && item.value !== null)
                .map((item) => (
                  <div
                    key={item.label}
                    className="p-2 rounded bg-surface-container-low border border-outline-variant text-center"
                  >
                    <span className="text-[10px] text-outline block">{item.label}</span>
                    <span className="font-bold text-on-surface">
                      {(item.value as number).toFixed(1)}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        </>
      )}

      <p className="text-[10px] font-mono text-outline">
        {isCams ? t('airQualityCard.coverageNoteCams') : t('airQualityCard.coverageNote')}
      </p>
    </section>
  );
}
