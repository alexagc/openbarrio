import React from 'react';
import { Footprints, Volume2, Waves, Landmark, Wind, Sun } from 'lucide-react';
import { useTranslation } from '../../i18n';

export type ThematicLens = 'urban' | 'silence' | 'risks' | 'planning' | 'health' | 'solar';

export interface ThematicLensSelectorProps {
  activeLens: ThematicLens;
  onSelectLens: (lens: ThematicLens) => void;
  className?: string;
}

interface LensDefinition {
  id: ThematicLens;
  labelKey: string;
  descKey: string;
  icon: React.ComponentType<{ className?: string }>;
  activeColor: string;
}

const LENSES: LensDefinition[] = [
  {
    id: 'urban',
    labelKey: 'map.lensUrban',
    descKey: 'map.lensUrbanDesc',
    icon: Footprints,
    activeColor: 'bg-primary text-on-primary shadow-sm',
  },
  {
    id: 'silence',
    labelKey: 'map.lensSilence',
    descKey: 'map.lensSilenceDesc',
    icon: Volume2,
    activeColor: 'bg-amber-500 text-slate-950 font-bold shadow-sm',
  },
  {
    id: 'risks',
    labelKey: 'map.lensRisks',
    descKey: 'map.lensRisksDesc',
    icon: Waves,
    activeColor: 'bg-sky-500 text-slate-950 font-bold shadow-sm',
  },
  {
    id: 'planning',
    labelKey: 'map.lensPlanning',
    descKey: 'map.lensPlanningDesc',
    icon: Landmark,
    activeColor: 'bg-indigo-500 text-white font-bold shadow-sm',
  },
  {
    id: 'health',
    labelKey: 'map.lensHealth',
    descKey: 'map.lensHealthDesc',
    icon: Wind,
    activeColor: 'bg-teal-400 text-slate-950 font-bold shadow-sm',
  },
  {
    id: 'solar',
    labelKey: 'map.lensSolar3D',
    descKey: 'map.lensSolarDesc',
    icon: Sun,
    activeColor: 'bg-yellow-400 text-slate-950 font-bold shadow-sm',
  },
];

export const ThematicLensSelector: React.FC<ThematicLensSelectorProps> = ({
  activeLens,
  onSelectLens,
  className = '',
}) => {
  const { t } = useTranslation();

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      data-testid="thematic-lens-tabs"
      className={`inline-flex flex-wrap items-center justify-center gap-1 p-1 rounded-2xl bg-surface-container-low/95 backdrop-blur-md border border-outline-variant shadow-2xl pointer-events-auto max-w-full ${className}`}
    >
      {LENSES.map((lens) => {
        const Icon = lens.icon;
        const isActive = activeLens === lens.id;
        const label = t(lens.labelKey);
        const description = t(lens.descKey);
        return (
          <button
            key={lens.id}
            type="button"
            data-testid={`lens-tab-${lens.id}`}
            onClick={() => onSelectLens(lens.id)}
            title={description}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-full font-mono text-[11px] transition-all duration-150 cursor-pointer whitespace-nowrap ${
              isActive
                ? lens.activeColor
                : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high/80'
            }`}
          >
            <Icon className={`w-3 h-3 shrink-0 ${isActive && lens.id === 'solar' ? 'animate-spin-slow' : ''}`} />
            <span className="font-semibold">{label}</span>
          </button>
        );
      })}
    </div>
  );
};
