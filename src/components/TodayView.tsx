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
    { id: 'mon', label: 'Monday', focus: 'Full Body A · Push & Legs' },
    { id: 'tue', label: 'Tuesday', focus: 'Full Body B · Pull & Hinge' },
    { id: 'wed', label: 'Wednesday', focus: 'Full Body C · Core & Cond.' },
    { id: 'thu', label: 'Thursday', focus: 'Full Body D · Upper & Post.' },
    { id: 'fri', label: 'Friday', focus: 'Full Body E · Strength & Mob.' },
    { id: 'wfh', label: 'Home Mode', focus: 'Indoor Routine' },
  ];

  const completedCount = exerciseList.filter((e) => todayLogs[e.id]?.completed).length;
  const completionPct =
    exerciseList.length > 0 ? Math.round((completedCount / exerciseList.length) * 100) : 0;

  return (
    <div className="flex flex-col pb-24 select-none">
      {/* Subheader (Larger tap targets) */}
      <div className="min-h-[48px] px-3.5 py-2 flex items-center justify-between border-b border-[#262a36] bg-[#161922] text-sm">
        {/* Day Name / Focus Dropdown Trigger */}
        <div className="relative min-w-0">
          <button
            onClick={() => setShowDayPicker(!showDayPicker)}
            className="flex items-center gap-1.5 font-medium text-[#cbd5e1] hover:text-white transition py-1"
          >
            <span className="text-white font-bold">{activeSchedule.name}</span>
            <span className="text-[#64748b]">·</span>
            <span className="text-[#94a3b8] text-xs truncate max-w-[160px]">
              {activeSchedule.focus}
            </span>
            <ChevronDown className="w-4 h-4 text-[#64748b] flex-shrink-0" />
          </button>

          {/* Day Dropdown Modal */}
          {showDayPicker && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setShowDayPicker(false)}
              />
              <div className="absolute top-10 left-0 z-40 w-64 rounded-xl bg-[#1c202a] border border-[#262a36] shadow-xl py-1.5 text-sm">
                {days.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => {
                      onSelectSchedule(d.id);
                      setShowDayPicker(false);
                    }}
                    className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between hover:bg-[#262a36] transition ${
                      activeSchedule.id === d.id ? 'text-[#10b981] font-semibold' : 'text-[#cbd5e1]'
                    }`}
                  >
                    <span>{d.label}</span>
                    <span className="text-[11px] text-[#64748b]">{d.focus}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Home Mode Toggle */}
        <button
          onClick={onToggleHomeMode}
          className={`h-9 px-3 rounded-lg flex items-center gap-1.5 text-xs font-semibold border transition active:scale-95 flex-shrink-0 ${
            isHomeMode
              ? 'bg-[#10b981]/20 border-[#10b981]/40 text-[#10b981]'
              : 'bg-[#1c202a] border-[#262a36] text-[#cbd5e1] hover:text-white'
          }`}
          title="Toggle Home Mode"
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
          <span>{isHomeMode ? 'Home' : 'Gym'}</span>
        </button>
      </div>

      {/* Session Progress Strip */}
      <div className="px-3.5 py-2 bg-[#14171f] border-b border-[#262a36] flex items-center gap-3">
        <div className="flex-1 h-2 rounded-full bg-[#262a36] overflow-hidden">
          <div
            className="h-full bg-[#10b981] rounded-full transition-all"
            style={{ width: `${completionPct}%` }}
          />
        </div>
        <span className="font-mono text-xs tabular-nums text-[#94a3b8] flex-shrink-0">
          {completedCount}/{exerciseList.length}
        </span>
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
