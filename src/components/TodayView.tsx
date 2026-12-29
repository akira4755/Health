import React, { useState } from 'react';
import {
  DaySchedule,
  ExerciseDefinition,
  ExerciseLogState,
} from '../types/gym.ts';
import { ExerciseRow } from './ExerciseRow.tsx';
import { ArrowLeftRight, ChevronDown } from 'lucide-react';

interface TodayViewProps {
  currentDaySchedule: DaySchedule;
  allSchedules: Record<string, DaySchedule>;
  masterExercises: Record<string, ExerciseDefinition>;
  todayLogs: Record<string, ExerciseLogState>;
  isHomeMode: boolean;
  onToggleHomeMode: () => void;
  onSelectSchedule: (scheduleId: string) => void;
  onToggleComplete: (exerciseId: string) => void;
  onOpenCalibration: (exercise: ExerciseDefinition) => void;
}

export const TodayView: React.FC<TodayViewProps> = ({
  currentDaySchedule,
  allSchedules,
  masterExercises,
  todayLogs,
  isHomeMode,
  onToggleHomeMode,
  onSelectSchedule,
  onToggleComplete,
  onOpenCalibration,
}) => {
  const [showDayPicker, setShowDayPicker] = useState(false);

  const activeSchedule = isHomeMode
    ? allSchedules['wfh'] || currentDaySchedule
    : currentDaySchedule;

  const exerciseList = activeSchedule.exerciseIds
    .map((id) => masterExercises[id])
    .filter(Boolean);

  const weightsList = exerciseList.filter(
    (e) => e.equipmentCategoryId !== 'cardio' && e.equipmentCategoryId !== 'mobility'
  );
  const cardioList = exerciseList.filter(
    (e) => e.equipmentCategoryId === 'cardio'
  );
  const stretchList = exerciseList.filter(
    (e) => e.equipmentCategoryId === 'mobility'
  );

  const days: { id: string; label: string; focus: string }[] = [
    { id: 'mon', label: 'Monday', focus: 'Chest & Back' },
    { id: 'tue', label: 'Tuesday', focus: 'Shoulders & Triceps' },
    { id: 'wed', label: 'Wednesday', focus: 'Abs, Forearms & Traps' },
    { id: 'thu', label: 'Thursday', focus: 'Back & Biceps' },
    { id: 'fri', label: 'Friday', focus: 'Legs & Chest Touch-up' },
    { id: 'wfh', label: 'Home Mode', focus: 'Indoor Routine' },
  ];

  return (
    <div className="flex flex-col min-h-[calc(100vh-48px)] pb-8 select-none">
      {/* Subtle Subheader (Single Line) */}
      <div className="h-9 px-3 flex items-center justify-between border-b border-[#262a36] bg-[#14171f] text-xs">
        {/* Day Name / Focus Dropdown Trigger */}
        <div className="relative">
          <button
            onClick={() => setShowDayPicker(!showDayPicker)}
            className="flex items-center gap-1 font-medium text-[#94a3b8] hover:text-white transition"
          >
            <span className="text-white font-semibold">{activeSchedule.name}</span>
            <span className="text-[#64748b]">·</span>
            <span className="text-[#94a3b8] truncate max-w-[170px]">
              {activeSchedule.focus}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#64748b] ml-0.5" />
          </button>

          {/* Minimal Day Dropdown Modal */}
          {showDayPicker && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setShowDayPicker(false)}
              />
              <div className="absolute top-8 left-0 z-40 w-56 rounded-xl bg-[#1c202a] border border-[#262a36] shadow-xl py-1 text-xs">
                {days.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => {
                      onSelectSchedule(d.id);
                      setShowDayPicker(false);
                    }}
                    className={`w-full text-left px-3 py-2 flex items-center justify-between hover:bg-[#262a36] transition ${
                      activeSchedule.id === d.id ? 'text-[#10b981] font-semibold' : 'text-[#cbd5e1]'
                    }`}
                  >
                    <span>{d.label}</span>
                    <span className="text-[10px] text-[#64748b]">{d.focus}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Subtle Home Mode Toggle */}
        <button
          onClick={onToggleHomeMode}
          className={`h-6 px-2 rounded flex items-center gap-1 text-[11px] font-semibold border transition active:scale-95 ${
            isHomeMode
              ? 'bg-[#10b981]/20 border-[#10b981]/40 text-[#10b981]'
              : 'bg-[#1c202a] border-[#262a36] text-[#64748b] hover:text-[#94a3b8]'
          }`}
          title="Toggle Home Mode"
        >
          <ArrowLeftRight className="w-3 h-3" />
          <span>{isHomeMode ? 'Home Mode' : 'Gym'}</span>
        </button>
      </div>

      {/* Unified List with Small Minimalist Dividers for Exercises, Cardio & Stretching */}
      <div className="flex-1 overflow-y-auto">
        {/* Exercises / Resistance Section */}
        {weightsList.length > 0 && (
          <div>
            <div className="h-6 px-3 flex items-center justify-between bg-[#14171f] border-b border-[#262a36] text-[10px] font-mono font-bold tracking-wider text-[#64748b] uppercase">
              <span>Exercises</span>
              <span>{weightsList.length}</span>
            </div>
            {weightsList.map((exercise) => (
              <ExerciseRow
                key={exercise.id}
                exercise={exercise}
                logState={todayLogs[exercise.id]}
                onToggleComplete={() => onToggleComplete(exercise.id)}
                onOpenCalibration={() => onOpenCalibration(exercise)}
              />
            ))}
          </div>
        )}

        {/* Cardio Section */}
        {cardioList.length > 0 && (
          <div>
            <div className="h-6 px-3 flex items-center justify-between bg-[#14171f] border-t border-b border-[#262a36] text-[10px] font-mono font-bold tracking-wider text-[#38bdf8] uppercase">
              <span>Cardio</span>
              <span>{cardioList.length}</span>
            </div>
            {cardioList.map((exercise) => (
              <ExerciseRow
                key={exercise.id}
                exercise={exercise}
                logState={todayLogs[exercise.id]}
                onToggleComplete={() => onToggleComplete(exercise.id)}
                onOpenCalibration={() => onOpenCalibration(exercise)}
              />
            ))}
          </div>
        )}

        {/* Stretching Section */}
        {stretchList.length > 0 && (
          <div>
            <div className="h-6 px-3 flex items-center justify-between bg-[#14171f] border-t border-b border-[#262a36] text-[10px] font-mono font-bold tracking-wider text-[#10b981] uppercase">
              <span>Stretching</span>
              <span>{stretchList.length}</span>
            </div>
            {stretchList.map((exercise) => (
              <ExerciseRow
                key={exercise.id}
                exercise={exercise}
                logState={todayLogs[exercise.id]}
                onToggleComplete={() => onToggleComplete(exercise.id)}
                onOpenCalibration={() => onOpenCalibration(exercise)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
