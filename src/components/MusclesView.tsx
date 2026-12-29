import React, { useState } from 'react';
import { MuscleGroup, PrimaryMuscle, ExerciseDefinition } from '../types/gym.ts';
import { MuscleDiagram } from './MuscleDiagram.tsx';
import { MUSCLE_GROUPS_LIST } from '../data/masterCatalog.ts';
import { Plus, SlidersHorizontal } from 'lucide-react';

interface MusclesViewProps {
  masterExercises: Record<string, ExerciseDefinition>;
  onOpenCalibration: (exercise: ExerciseDefinition) => void;
  onAddToToday: (exerciseId: string) => void;
}

// Map diagram muscle region keys to catalog PrimaryMuscle values
const MUSCLE_MAP: Record<MuscleGroup, PrimaryMuscle[]> = {
  chest: ['Chest'],
  front_delts: ['Shoulders'],
  rear_delts: ['Rear Delts', 'Shoulders'],
  triceps: ['Triceps'],
  biceps: ['Biceps'],
  forearms: ['Forearms'],
  abs_obliques: ['Abs', 'Abs/Obliques'],
  quads: ['Quads'],
  hamstrings: ['Hamstrings'],
  glutes: ['Glutes', 'Hips', 'Hip Flexors'],
  calves: ['Calves'],
  lats: ['Lats'],
  upper_back_traps: ['Upper Back', 'Traps'],
  lower_back: ['Lower Back'],
};

// Reverse map: PrimaryMuscle pill -> anatomical diagram MuscleGroup highlight
const PRIMARY_TO_DIAGRAM: Partial<Record<PrimaryMuscle, MuscleGroup>> = {
  Chest: 'chest',
  Shoulders: 'front_delts',
  'Rear Delts': 'rear_delts',
  Triceps: 'triceps',
  Biceps: 'biceps',
  Forearms: 'forearms',
  Abs: 'abs_obliques',
  'Abs/Obliques': 'abs_obliques',
  Quads: 'quads',
  Hamstrings: 'hamstrings',
  Glutes: 'glutes',
  Hips: 'glutes',
  'Hip Flexors': 'glutes',
  Calves: 'calves',
  Lats: 'lats',
  'Upper Back': 'upper_back_traps',
  Traps: 'upper_back_traps',
  'Lower Back': 'lower_back',
};

export const MusclesView: React.FC<MusclesViewProps> = ({
  masterExercises,
  onOpenCalibration,
  onAddToToday,
}) => {
  const [selectedDiagramMuscle, setSelectedDiagramMuscle] = useState<MuscleGroup | null>('chest');
  const [selectedPrimaryMuscle, setSelectedPrimaryMuscle] = useState<PrimaryMuscle | null>(null);

  const allExercises = Object.values(masterExercises);

  // Compute filtered exercises based on active selection
  const filteredExercises = allExercises.filter((e) => {
    if (selectedPrimaryMuscle) {
      return e.primaryMuscle === selectedPrimaryMuscle;
    }
    if (selectedDiagramMuscle) {
      const targets = MUSCLE_MAP[selectedDiagramMuscle] || [];
      return targets.includes(e.primaryMuscle);
    }
    return true;
  });

  const activeLabel = selectedPrimaryMuscle
    ? selectedPrimaryMuscle
    : selectedDiagramMuscle
    ? selectedDiagramMuscle.replace(/_/g, ' ')
    : 'All';

  return (
    <div className="pb-16 select-none">
      {/* Interactive Muscle SVG Canvas */}
      <div className="p-3 bg-[#14171f] border-b border-[#262a36]">
        <MuscleDiagram
          selectedMuscle={selectedDiagramMuscle}
          onSelectMuscle={(m) => {
            setSelectedDiagramMuscle(m);
            setSelectedPrimaryMuscle(null);
          }}
        />
      </div>

      {/* Quick Muscle Pills Carousel */}
      <div className="flex gap-1.5 overflow-x-auto p-2.5 bg-[#161922] border-b border-[#262a36] no-scrollbar">
        {MUSCLE_GROUPS_LIST.map((m) => {
          const isSelected = selectedPrimaryMuscle === m.id;
          return (
            <button
              key={m.id}
              onClick={() => {
                const nextPrimary = isSelected ? null : m.id;
                setSelectedPrimaryMuscle(nextPrimary);
                setSelectedDiagramMuscle(nextPrimary ? PRIMARY_TO_DIAGRAM[nextPrimary] || null : null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                isSelected
                  ? 'bg-[#f43f5e] text-white'
                  : 'bg-[#1c202a] text-[#94a3b8] hover:text-white border border-[#262a36]'
              }`}
            >
              {m.label}
            </button>
          );
        })}
      </div>

      {/* Filtered Exercises List */}
      <div className="divide-y divide-[#262a36]">
        <div className="px-3 py-2 bg-[#14171f] text-[11px] font-mono text-[#64748b] uppercase tracking-wider flex justify-between">
          <span className="capitalize">
            {activeLabel} ({filteredExercises.length})
          </span>
          <span>Weights</span>
        </div>

        {filteredExercises.map((ex) => (
          <div
            key={ex.id}
            className="h-11 px-3 flex items-center justify-between bg-[#1c202a] hover:bg-[#222734] transition-colors"
          >
            <div
              onClick={() => onOpenCalibration(ex)}
              className="flex-1 min-w-0 pr-2 cursor-pointer"
            >
              <span className="text-xs font-semibold text-white truncate block">
                {ex.name}
              </span>
              <span className="text-[10px] text-[#64748b] block">
                {ex.equipmentName}
              </span>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0 font-mono text-[11px] tabular-nums text-[#94a3b8]">
              <span onClick={() => onOpenCalibration(ex)} className="cursor-pointer">
                {ex.defaultWeights.join('/')} {ex.unit}
              </span>

              <button
                type="button"
                onClick={() => onOpenCalibration(ex)}
                className="p-1 rounded text-[#64748b] hover:text-white"
                title="Calibrate"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => onAddToToday(ex.id)}
                className="h-6 px-1.5 rounded bg-[#262a36] hover:bg-[#323746] text-[#10b981] text-[10px] font-bold flex items-center gap-0.5 transition"
                title="Add to Today's Routine"
              >
                <Plus className="w-3 h-3" />
                <span>Today</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
