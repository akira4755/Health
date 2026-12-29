import React from 'react';
import { ExerciseDefinition, ExerciseLogState } from '../types/gym.ts';
import { Check } from 'lucide-react';
import { useLongPress } from '../hooks/useLongPress.ts';

interface ExerciseRowProps {
  exercise: ExerciseDefinition;
  logState?: ExerciseLogState;
  onToggleComplete: () => void;
  onOpenCalibration: () => void;
}

export const ExerciseRow: React.FC<ExerciseRowProps> = ({
  exercise,
  logState,
  onToggleComplete,
  onOpenCalibration,
}) => {
  const isCompleted = logState?.completed || false;
  const weights = logState?.weights || exercise.defaultWeights;

  const longPressProps = useLongPress({
    thresholdMs: 400,
    onLongPress: onOpenCalibration,
    onClick: onToggleComplete,
  });

  return (
    <div
      {...longPressProps}
      className={`h-[40px] px-3 flex items-center justify-between border-b border-[#262a36] cursor-pointer select-none touch-manipulation transition-colors ${
        isCompleted
          ? 'bg-[#14171f]/80 text-[#64748b] opacity-60'
          : 'bg-[#1c202a] text-[#e2e8f0] hover:bg-[#222734] active:bg-[#252b3a]'
      }`}
      style={{ userSelect: 'none', WebkitUserSelect: 'none' }}
    >
      {/* Left: Checkbox + Name + Machine (Smaller & Greyish font) */}
      <div className="flex items-center gap-2.5 min-w-0 pr-2">
        <div
          className={`w-5 h-5 rounded flex items-center justify-center border flex-shrink-0 transition-colors ${
            isCompleted
              ? 'bg-[#10b981] border-[#10b981] text-[#14171f]'
              : 'border-[#394050] bg-[#14171f]'
          }`}
        >
          {isCompleted && <Check className="w-3.5 h-3.5 stroke-[3]" />}
        </div>

        <div className="flex items-baseline gap-1.5 min-w-0 truncate">
          <span
            className={`text-xs font-medium truncate ${
              isCompleted ? 'line-through text-[#64748b]' : 'text-[#f1f5f9]'
            }`}
          >
            {exercise.name}
          </span>
          <span className="text-[10px] text-[#64748b] font-normal truncate">
            {exercise.equipmentName}
          </span>
        </div>
      </div>

      {/* Right: Weights / Times / Reps in Tabular Numeral Format */}
      <div className="flex-shrink-0 font-mono text-[11px] tabular-nums font-semibold text-right">
        <span className={isCompleted ? 'text-[#64748b]' : 'text-[#94a3b8]'}>
          {weights.join(' / ')}
        </span>
        <span className="text-[10px] text-[#64748b] ml-1 font-sans">
          {exercise.unit}
        </span>
      </div>
    </div>
  );
};
