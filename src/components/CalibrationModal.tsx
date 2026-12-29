import React, { useState } from 'react';
import { ExerciseDefinition } from '../types/gym.ts';
import { Minus, Plus, X, ArrowLeftRight, Check } from 'lucide-react';

interface CalibrationModalProps {
  exercise: ExerciseDefinition;
  currentWeights: number[];
  currentDifficulty?: 'Easy' | 'Good' | 'Hard';
  currentSettings?: { speed?: string; incline?: string; resistance?: string };
  allExercises: Record<string, ExerciseDefinition>;
  onSaveWeights: (
    weights: number[],
    difficulty?: 'Easy' | 'Good' | 'Hard',
    settings?: { speed?: string; incline?: string; resistance?: string },
    newUnit?: 'kg' | 'reps' | 'sec' | 'min'
  ) => void;
  onSwapExercise?: (newExerciseId: string) => void;
  onClose: () => void;
}

export const CalibrationModal: React.FC<CalibrationModalProps> = ({
  exercise,
  currentWeights,
  currentDifficulty,
  currentSettings,
  allExercises,
  onSaveWeights,
  onSwapExercise,
  onClose,
}) => {
  const [weights, setWeights] = useState<number[]>([...currentWeights]);
  const [difficulty, setDifficulty] = useState<'Easy' | 'Good' | 'Hard' | undefined>(currentDifficulty);
  const [speed, setSpeed] = useState(currentSettings?.speed || exercise.settings?.speed || '');
  const [incline, setIncline] = useState(currentSettings?.incline || exercise.settings?.incline || '');
  const [resistance, setResistance] = useState(currentSettings?.resistance || exercise.settings?.resistance || '');
  const [unit, setUnit] = useState<'kg' | 'reps' | 'sec' | 'min'>(exercise.unit);
  const isMobility = exercise.equipmentCategoryId === 'mobility';
  const isCardio = exercise.equipmentCategoryId === 'cardio';
  const isGluteBridge = exercise.id === 'ex_117' || exercise.name.toLowerCase().includes('glute bridge');
  const [showSwapList, setShowSwapList] = useState(false);

  const step = unit === 'kg'
    ? (exercise.stepIncrement > 0 && exercise.stepIncrement !== 1 ? exercise.stepIncrement : 2.5)
    : exercise.stepIncrement;

  const handleAdjust = (index: number, delta: number) => {
    setWeights((prev) => {
      const copy = [...prev];
      const nextVal = Math.max(0, Number((copy[index] + delta).toFixed(1)));
      copy[index] = nextVal;
      return copy;
    });
  };

  const handleSave = () => {
    onSaveWeights(weights, difficulty, {
      speed: speed.trim() || undefined,
      incline: incline.trim() || undefined,
      resistance: resistance.trim() || undefined,
    }, unit);
    onClose();
  };

  // Find candidate exercises targeting the same muscle group
  const sameMuscleCandidates = Object.values(allExercises).filter(
    (e) => e.id !== exercise.id && e.primaryMuscle === exercise.primaryMuscle
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in select-none">
      <div className="w-full max-w-md bg-[#161922] border-t sm:border border-[#262a36] rounded-t-2xl sm:rounded-2xl p-4 text-[#e2e8f0] shadow-2xl safe-area-bottom">
        {/* Header */}
        <div className="flex items-start justify-between pb-3 border-b border-[#262a36]">
          <div>
            <span className="text-[11px] font-mono text-[#64748b] uppercase tracking-wider block">
              {exercise.equipmentName} · {exercise.primaryMuscle}
            </span>
            <h3 className="text-base font-bold text-white leading-snug">
              {exercise.name}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#64748b] hover:text-white hover:bg-[#262a36] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {showSwapList ? (
          /* Swap List View */
          <div className="py-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#94a3b8]">
                Swap With Same Target:
              </span>
              <button
                onClick={() => setShowSwapList(false)}
                className="text-xs text-[#10b981] hover:underline"
              >
                Back to Steppers
              </button>
            </div>
            <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
              {sameMuscleCandidates.map((candidate) => (
                <button
                  key={candidate.id}
                  onClick={() => {
                    if (onSwapExercise) onSwapExercise(candidate.id);
                    onClose();
                  }}
                  className="w-full text-left p-2.5 rounded-xl bg-[#1c202a] hover:bg-[#262a36] border border-[#262a36] flex items-center justify-between text-xs transition"
                >
                  <div>
                    <span className="font-semibold text-white block">{candidate.name}</span>
                    <span className="text-[10px] text-[#64748b]">{candidate.equipmentName}</span>
                  </div>
                  <span className="font-mono text-[11px] text-[#94a3b8]">
                    {candidate.defaultWeights.join('/')} {candidate.unit}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          /* Steppers & Settings */
          <div className="py-3 space-y-3">
            {/* Unit toggle for mobility / stretching (seconds vs counts/reps) */}
            {isMobility && (
              <div className="flex items-center justify-between p-2 rounded-xl bg-[#1c202a] border border-[#262a36]">
                <span className="text-xs text-[#94a3b8] font-medium">Measurement Mode:</span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setUnit('sec')}
                    className={`px-2.5 py-1 rounded text-xs font-semibold transition ${
                      unit === 'sec'
                        ? 'bg-[#10b981] text-[#14171f]'
                        : 'bg-[#262a36] text-[#94a3b8]'
                    }`}
                  >
                    Seconds (sec)
                  </button>
                  <button
                    type="button"
                    onClick={() => setUnit('reps')}
                    className={`px-2.5 py-1 rounded text-xs font-semibold transition ${
                      unit === 'reps'
                        ? 'bg-[#10b981] text-[#14171f]'
                        : 'bg-[#262a36] text-[#94a3b8]'
                    }`}
                  >
                    Counts (reps)
                  </button>
                </div>
              </div>
            )}

            {/* Unit toggle for Glute Bridge (reps vs kg) */}
            {isGluteBridge && (
              <div className="flex items-center justify-between p-2 rounded-xl bg-[#1c202a] border border-[#262a36]">
                <span className="text-xs text-[#94a3b8] font-medium">Load Mode:</span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setUnit('reps')}
                    className={`px-2.5 py-1 rounded text-xs font-semibold transition ${
                      unit === 'reps'
                        ? 'bg-[#10b981] text-[#14171f]'
                        : 'bg-[#262a36] text-[#94a3b8]'
                    }`}
                  >
                    Bodyweight (reps)
                  </button>
                  <button
                    type="button"
                    onClick={() => setUnit('kg')}
                    className={`px-2.5 py-1 rounded text-xs font-semibold transition ${
                      unit === 'kg'
                        ? 'bg-[#10b981] text-[#14171f]'
                        : 'bg-[#262a36] text-[#94a3b8]'
                    }`}
                  >
                    Dumbbell (kg)
                  </button>
                </div>
              </div>
            )}

            {/* Value Steppers */}
            <div className="space-y-2">
              {weights.map((val, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-2 rounded-xl bg-[#1c202a] border border-[#262a36]"
                >
                  <div className="w-16">
                    <span className="text-[11px] font-mono font-bold text-[#64748b] block">
                      {weights.length === 1 ? 'Target' : `#${idx + 1}`}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleAdjust(idx, -step)}
                      className="min-h-[44px] min-w-[44px] h-11 w-11 rounded-lg bg-[#262a36] hover:bg-[#323746] active:scale-95 text-white flex items-center justify-center font-bold text-sm transition"
                    >
                      <Minus className="w-4 h-4" />
                    </button>

                    <div className="w-16 text-center font-mono font-bold text-base text-white">
                      {val}
                      <span className="text-[10px] text-[#64748b] ml-0.5 font-sans">
                        {unit}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAdjust(idx, step)}
                      className="min-h-[44px] min-w-[44px] h-11 w-11 rounded-lg bg-[#262a36] hover:bg-[#323746] active:scale-95 text-white flex items-center justify-center font-bold text-sm transition"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Cardio specifics: Speed, Incline, Resistance */}
            {isCardio && (
              <div className="p-2.5 rounded-xl bg-[#1c202a] border border-[#262a36] space-y-2">
                <span className="text-[11px] font-semibold text-[#64748b] block">
                  Cardio Settings:
                </span>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="text-[10px] text-[#64748b] block">Speed</label>
                    <input
                      type="text"
                      placeholder="e.g. 4.8 km/h"
                      value={speed}
                      onChange={(e) => setSpeed(e.target.value)}
                      className="w-full bg-[#14171f] border border-[#262a36] rounded px-2 py-1 text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-[#64748b] block">Incline / Resistance</label>
                    <input
                      type="text"
                      placeholder="e.g. 8% or Level 5"
                      value={incline || resistance}
                      onChange={(e) => {
                        setIncline(e.target.value);
                        setResistance(e.target.value);
                      }}
                      className="w-full bg-[#14171f] border border-[#262a36] rounded px-2 py-1 text-white"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Session Feel Selector */}
            <div>
              <span className="text-[11px] font-semibold text-[#64748b] block mb-1.5">
                Session Feel:
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['Easy', 'Good', 'Hard'] as const).map((rating) => {
                  const isSelected = difficulty === rating;
                  return (
                    <button
                      key={rating}
                      type="button"
                      onClick={() => setDifficulty(isSelected ? undefined : rating)}
                      className={`min-h-[40px] py-1.5 rounded-lg text-xs font-semibold transition ${
                        isSelected
                          ? rating === 'Easy'
                            ? 'bg-[#10b981] text-[#14171f]'
                            : rating === 'Good'
                            ? 'bg-[#e2e8f0] text-[#14171f]'
                            : 'bg-[#f43f5e] text-white'
                          : 'bg-[#1c202a] text-[#94a3b8] border border-[#262a36] hover:bg-[#262a36]'
                      }`}
                    >
                      {rating}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick Swap Button */}
            {onSwapExercise && sameMuscleCandidates.length > 0 && (
              <button
                type="button"
                onClick={() => setShowSwapList(true)}
                className="w-full py-2 px-3 rounded-lg border border-[#262a36] text-xs font-medium text-[#94a3b8] hover:text-white hover:bg-[#1c202a] flex items-center justify-center gap-1.5 transition"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>Swap Exercise for Today</span>
              </button>
            )}
          </div>
        )}

        {/* Footer actions */}
        <div className="pt-2 border-t border-[#262a36] flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] rounded-xl bg-[#1c202a] hover:bg-[#262a36] text-xs font-semibold text-[#94a3b8] transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 min-h-[44px] rounded-xl bg-[#10b981] hover:bg-[#059669] text-xs font-bold text-[#14171f] flex items-center justify-center gap-1.5 transition active:scale-98"
          >
            <Check className="w-4 h-4 stroke-[2.5]" />
            <span>Save</span>
          </button>
        </div>
      </div>
    </div>
  );
};
