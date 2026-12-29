import React, { useState } from 'react';
import { MuscleGroup } from '../types/gym.ts';

interface MuscleDiagramProps {
  selectedMuscle: MuscleGroup | null;
  onSelectMuscle: (muscle: MuscleGroup) => void;
}

interface HitZone {
  muscle: MuscleGroup;
  label: string;
  // Coordinates in the 407 x 355 SVG coordinate system of muscles_front_and_back.svg
  shapes: Array<{ cx: number; cy: number; rx: number; ry: number; rot?: number }>;
}

const FRONT_ZONES: HitZone[] = [
  {
    muscle: 'chest',
    label: 'Chest',
    shapes: [
      { cx: 88, cy: 95, rx: 16, ry: 12 },
      { cx: 118, cy: 95, rx: 16, ry: 12 },
    ],
  },
  {
    muscle: 'front_delts',
    label: 'Shoulders',
    shapes: [
      { cx: 65, cy: 87, rx: 11, ry: 13 },
      { cx: 141, cy: 87, rx: 11, ry: 13 },
    ],
  },
  {
    muscle: 'biceps',
    label: 'Biceps',
    shapes: [
      { cx: 56, cy: 118, rx: 9, ry: 17, rot: 12 },
      { cx: 150, cy: 118, rx: 9, ry: 17, rot: -12 },
    ],
  },
  {
    muscle: 'forearms',
    label: 'Forearms',
    shapes: [
      { cx: 43, cy: 154, rx: 8, ry: 20, rot: 18 },
      { cx: 163, cy: 154, rx: 8, ry: 20, rot: -18 },
    ],
  },
  {
    muscle: 'abs_obliques',
    label: 'Abs & Obliques',
    shapes: [{ cx: 103, cy: 138, rx: 22, ry: 30 }],
  },
  {
    muscle: 'quads',
    label: 'Quads',
    shapes: [
      { cx: 84, cy: 215, rx: 16, ry: 36, rot: 4 },
      { cx: 122, cy: 215, rx: 16, ry: 36, rot: -4 },
    ],
  },
  {
    muscle: 'calves',
    label: 'Calves',
    shapes: [
      { cx: 82, cy: 292, rx: 10, ry: 28 },
      { cx: 124, cy: 292, rx: 10, ry: 28 },
    ],
  },
];

const BACK_ZONES: HitZone[] = [
  {
    muscle: 'upper_back_traps',
    label: 'Upper Back & Traps',
    shapes: [{ cx: 305, cy: 86, rx: 24, ry: 22 }],
  },
  {
    muscle: 'rear_delts',
    label: 'Rear Delts',
    shapes: [
      { cx: 267, cy: 89, rx: 11, ry: 13 },
      { cx: 343, cy: 89, rx: 11, ry: 13 },
    ],
  },
  {
    muscle: 'triceps',
    label: 'Triceps',
    shapes: [
      { cx: 258, cy: 120, rx: 9, ry: 18, rot: 12 },
      { cx: 352, cy: 120, rx: 9, ry: 18, rot: -12 },
    ],
  },
  {
    muscle: 'lats',
    label: 'Lats',
    shapes: [
      { cx: 283, cy: 118, rx: 13, ry: 20, rot: -10 },
      { cx: 327, cy: 118, rx: 13, ry: 20, rot: 10 },
    ],
  },
  {
    muscle: 'lower_back',
    label: 'Lower Back',
    shapes: [{ cx: 305, cy: 148, rx: 18, ry: 16 }],
  },
  {
    muscle: 'glutes',
    label: 'Glutes',
    shapes: [
      { cx: 289, cy: 181, rx: 16, ry: 18 },
      { cx: 321, cy: 181, rx: 16, ry: 18 },
    ],
  },
  {
    muscle: 'hamstrings',
    label: 'Hamstrings',
    shapes: [
      { cx: 287, cy: 226, rx: 14, ry: 30 },
      { cx: 323, cy: 226, rx: 14, ry: 30 },
    ],
  },
  {
    muscle: 'calves',
    label: 'Calves',
    shapes: [
      { cx: 285, cy: 292, rx: 11, ry: 28 },
      { cx: 325, cy: 292, rx: 11, ry: 28 },
    ],
  },
];

export const MuscleDiagram: React.FC<MuscleDiagramProps> = ({
  selectedMuscle,
  onSelectMuscle,
}) => {
  const [view, setView] = useState<'front' | 'back'>('front');
  const activeZones = view === 'front' ? FRONT_ZONES : BACK_ZONES;

  return (
    <div className="bg-[#14171f] text-[#e2e8f0]">
      {/* Front / Back Toggle Tabs */}
      <div className="flex items-center justify-center gap-2 mb-2.5">
        <button
          type="button"
          onClick={() => setView('front')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition border ${
            view === 'front'
              ? 'bg-[#10b981] border-[#10b981] text-[#14171f]'
              : 'bg-[#1c202a] border-[#262a36] text-[#94a3b8] hover:text-white'
          }`}
        >
          Front
        </button>
        <button
          type="button"
          onClick={() => setView('back')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition border ${
            view === 'back'
              ? 'bg-[#10b981] border-[#10b981] text-[#14171f]'
              : 'bg-[#1c202a] border-[#262a36] text-[#94a3b8] hover:text-white'
          }`}
        >
          Back
        </button>
      </div>

      {/* Anatomical SVG Canvas using public/muscles_front_and_back.svg */}
      <div className="relative flex justify-center items-center py-1">
        <svg
          viewBox={view === 'front' ? '0 0 205 355' : '202 0 205 355'}
          className="w-60 h-80 select-none touch-manipulation rounded-xl bg-[#1a1e28] border border-[#262a36] p-1"
        >
          <image
            href="/muscles_front_and_back.svg"
            x="0"
            y="0"
            width="407"
            height="355"
            opacity="0.92"
          />

          {/* Interactive Clickable Muscle Overlays */}
          {activeZones.map((zone) => {
            const isSel = selectedMuscle === zone.muscle;
            return (
              <g
                key={`${view}_${zone.muscle}`}
                onClick={() => onSelectMuscle(zone.muscle)}
                className="cursor-pointer"
              >
                <title>{zone.label}</title>
                {zone.shapes.map((s, idx) => (
                  <ellipse
                    key={idx}
                    cx={s.cx}
                    cy={s.cy}
                    rx={s.rx}
                    ry={s.ry}
                    transform={s.rot ? `rotate(${s.rot} ${s.cx} ${s.cy})` : undefined}
                    fill={isSel ? 'rgba(16, 185, 129, 0.45)' : 'rgba(16, 185, 129, 0.01)'}
                    stroke={isSel ? '#34d399' : 'transparent'}
                    strokeWidth={isSel ? 2.2 : 0}
                  />
                ))}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
