import React, { useState, useEffect } from 'react';
import { MuscleGroup } from '../types/gym.ts';
import { MUSCLE_SVG_INNER } from '../data/muscleSvgMarkup.ts';

interface MuscleDiagramProps {
  selectedMuscle: MuscleGroup | null;
  onSelectMuscle: (muscle: MuscleGroup) => void;
}

const BACK_ONLY_MUSCLES = new Set<MuscleGroup>([
  'rear_delts',
  'triceps',
  'lats',
  'upper_back_traps',
  'lower_back',
  'glutes',
  'hamstrings',
]);

const FRONT_ONLY_MUSCLES = new Set<MuscleGroup>([
  'chest',
  'front_delts',
  'biceps',
  'abs_obliques',
  'quads',
]);

const MUSCLE_LABELS: Record<MuscleGroup, string> = {
  chest: 'Chest',
  front_delts: 'Shoulders',
  rear_delts: 'Rear Delts',
  triceps: 'Triceps',
  biceps: 'Biceps',
  forearms: 'Forearms',
  abs_obliques: 'Abs & Obliques',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  calves: 'Calves',
  lats: 'Lats',
  upper_back_traps: 'Upper Back & Traps',
  lower_back: 'Lower Back',
};

export const MuscleDiagram: React.FC<MuscleDiagramProps> = ({
  selectedMuscle,
  onSelectMuscle,
}) => {
  const [view, setView] = useState<'front' | 'back'>('front');

  // Auto-flip to front or back when a muscle exclusive to that side is selected
  useEffect(() => {
    if (!selectedMuscle) return;
    if (BACK_ONLY_MUSCLES.has(selectedMuscle)) {
      setView('back');
    } else if (FRONT_ONLY_MUSCLES.has(selectedMuscle)) {
      setView('front');
    }
  }, [selectedMuscle]);

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const target = e.target as Element | null;
    const muscleEl = target?.closest?.('[data-muscle]');
    const muscle = muscleEl?.getAttribute('data-muscle') as MuscleGroup | null;
    if (muscle) {
      onSelectMuscle(muscle);
    }
  };

  return (
    <div className="bg-[#14171f] text-[#e2e8f0] select-none">
      {/* Dynamic anatomical vector styling */}
      <style>{`
        .anat-svg .m-base {
          fill: #1b2230;
          stroke: #334155;
          stroke-width: 0.65;
          stroke-linejoin: round;
        }
        .anat-svg .m-tendon {
          fill: #242f42;
          stroke: #3b4b63;
          stroke-width: 0.55;
          stroke-linejoin: round;
        }
        .anat-svg .m-detail {
          fill: #2a364c;
          stroke: #3e4f68;
          stroke-width: 0.55;
          stroke-linejoin: round;
        }
        .anat-svg .m-line {
          fill: none;
          stroke: #475569;
          stroke-width: 0.65;
          stroke-linecap: round;
          pointer-events: none;
        }
        .anat-svg .m-muscle {
          fill: #303f59;
          stroke: #4f6689;
          stroke-width: 0.75;
          stroke-linejoin: round;
          cursor: pointer;
          transition: fill 150ms ease, stroke 150ms ease;
        }
        .anat-svg .m-muscle:active {
          fill: #fb7185;
        }
        ${
          selectedMuscle
            ? `.anat-svg .m-${selectedMuscle} {
                 fill: #f43f5e !important;
                 stroke: #fda4af !important;
                 stroke-width: 1.05 !important;
                 filter: drop-shadow(0 0 3.5px rgba(244, 63, 94, 0.5));
               }`
            : ''
        }
      `}</style>

      {/* Top Controls: Front / Back Toggle + Selected Muscle Badge */}
      <div className="flex items-center justify-between gap-2 mb-2.5 px-1">
        <div className="inline-flex rounded-lg bg-[#1c202a] p-0.5 border border-[#262a36]">
          <button
            type="button"
            onClick={() => setView('front')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition ${
              view === 'front'
                ? 'bg-[#f43f5e] text-white shadow-sm'
                : 'text-[#94a3b8] hover:text-white'
            }`}
          >
            Front
          </button>
          <button
            type="button"
            onClick={() => setView('back')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition ${
              view === 'back'
                ? 'bg-[#f43f5e] text-white shadow-sm'
                : 'text-[#94a3b8] hover:text-white'
            }`}
          >
            Back
          </button>
        </div>

        <div className="text-xs font-mono">
          {selectedMuscle ? (
            <span className="px-2.5 py-1 rounded-md bg-[#f43f5e]/15 border border-[#f43f5e]/40 text-[#fda4af] font-semibold">
              {MUSCLE_LABELS[selectedMuscle]}
            </span>
          ) : (
            <span className="text-[#64748b]">Tap a muscle</span>
          )}
        </div>
      </div>

      {/* Inline Polished Anatomical Vector SVG */}
      <div className="relative flex justify-center items-center py-1 rounded-xl bg-[#161b26] border border-[#262a36]">
        <svg
          viewBox={view === 'front' ? '4 0 198 355' : '212 0 198 355'}
          onClick={handleSvgClick}
          className="anat-svg w-64 h-[330px] select-none touch-manipulation"
          dangerouslySetInnerHTML={{ __html: MUSCLE_SVG_INNER }}
        />
      </div>
    </div>
  );
};
