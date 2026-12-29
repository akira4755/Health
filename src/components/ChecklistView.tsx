import React, { useState } from 'react';
import {
  Check,
  Plus,
  Trash2,
  Pencil,
  ChevronUp,
  ChevronDown,
  Moon,
  Sun,
  BellOff,
  Utensils,
} from 'lucide-react';
import { HabitCategory, HabitItem, ReminderSettings } from '../types/gym.ts';

export const DEFAULT_HABIT_ITEMS: HabitItem[] = [
  { id: 'h_write', text: 'Write 50 words', category: 'daily' },
  { id: 'h_gym', text: '30 min of Gym', category: 'daily' },
  { id: 'h_meditate', text: 'Meditate for 15 min', category: 'daily' },
  { id: 'h_skincare', text: 'Skincare', category: 'daily' },
  { id: 'h_lipcare', text: 'Lipcare', category: 'daily' },
  { id: 'h_vitamins', text: 'Take Vitamins', category: 'daily' },
  { id: 'h_nochess', text: 'No chess', category: 'daily' },
  { id: 'h_job', text: 'Apply for a job', category: 'daily' },
  { id: 'h_french', text: 'Learn French', category: 'daily' },
  { id: 'n_meals', text: 'Log final meals for the day', category: 'night' },
  { id: 'n_dailylog', text: 'Fill the daily log, last thing on screen', category: 'night' },
  { id: 'n_brush', text: 'Brush teeth at night', category: 'night' },
  { id: 'n_meds', text: 'Night meds & topicals', category: 'night' },
];

interface ChecklistViewProps {
  items: HabitItem[];
  todayCompletions: Record<string, boolean>;
  reminderSettings: ReminderSettings;
  onToggleItem: (id: string) => void;
  onAddItem: (text: string, category: HabitCategory) => void;
  onUpdateItem: (id: string, text: string, category: HabitCategory) => void;
  onDeleteItem: (id: string) => void;
  onMoveItem: (id: string, direction: 'up' | 'down') => void;
  onSnoozeNight: () => Promise<void>;
  onJumpToMeals: () => void;
}

function formatSnoozeTime(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime()) || d.getTime() <= Date.now()) return null;
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
}

export const ChecklistView: React.FC<ChecklistViewProps> = ({
  items,
  todayCompletions,
  reminderSettings,
  onToggleItem,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  onMoveItem,
  onSnoozeNight,
  onJumpToMeals,
}) => {
  const [editMode, setEditMode] = useState(false);
  const [newText, setNewText] = useState('');
  const [newCategory, setNewCategory] = useState<HabitCategory>('daily');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [editingCat, setEditingCat] = useState<HabitCategory>('daily');
  const [isSnoozing, setIsSnoozing] = useState(false);

  const dailyItems = items.filter((i) => i.category === 'daily');
  const nightItems = items.filter((i) => i.category === 'night');

  const totalCount = items.length;
  const doneCount = items.filter((i) => todayCompletions[i.id]).length;
  const nightDoneCount = nightItems.filter((i) => todayCompletions[i.id]).length;
  const snoozedTimeLabel = formatSnoozeTime(reminderSettings.snoozedUntil);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newText.trim();
    if (!trimmed) return;
    onAddItem(trimmed, newCategory);
    setNewText('');
  };

  const startEditing = (item: HabitItem) => {
    setEditingId(item.id);
    setEditingText(item.text);
    setEditingCat(item.category);
  };

  const commitEdit = () => {
    if (!editingId) return;
    const trimmed = editingText.trim();
    if (trimmed) {
      onUpdateItem(editingId, trimmed, editingCat);
    }
    setEditingId(null);
  };

  const handleSnoozeClick = async () => {
    setIsSnoozing(true);
    try {
      await onSnoozeNight();
    } finally {
      setIsSnoozing(false);
    }
  };

  const renderRow = (item: HabitItem) => {
    const checked = Boolean(todayCompletions[item.id]);
    const isBeingEdited = editMode && editingId === item.id;

    if (isBeingEdited) {
      return (
        <div
          key={item.id}
          className="px-3 py-2 bg-[#1c202a] flex items-center gap-2 border-b border-[#262a36]"
        >
          <input
            type="text"
            value={editingText}
            onChange={(e) => setEditingText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitEdit();
              if (e.key === 'Escape') setEditingId(null);
            }}
            autoFocus
            className="flex-1 min-w-0 bg-[#14171f] border border-[#10b981] rounded px-2 py-1 text-xs text-white select-text focus:outline-none"
          />
          <select
            value={editingCat}
            onChange={(e) => setEditingCat(e.target.value as HabitCategory)}
            className="bg-[#14171f] border border-[#262a36] rounded px-1.5 py-1 text-[11px] text-[#cbd5e1]"
          >
            <option value="daily">Daily</option>
            <option value="night">Night</option>
          </select>
          <button
            type="button"
            onClick={commitEdit}
            className="px-2 py-1 rounded bg-[#10b981] text-[#14171f] text-[11px] font-bold"
          >
            Save
          </button>
        </div>
      );
    }

    return (
      <div
        key={item.id}
        className="min-h-[42px] px-3 py-2 bg-[#1c202a] hover:bg-[#222734] border-b border-[#262a36]/80 flex items-center justify-between gap-2 transition-colors"
      >
        <button
          type="button"
          onClick={() => (editMode ? startEditing(item) : onToggleItem(item.id))}
          className="flex-1 min-w-0 flex items-center gap-2.5 text-left"
        >
          <span
            className={`w-4 h-4 rounded flex-shrink-0 border flex items-center justify-center transition-colors ${
              checked
                ? 'bg-[#10b981] border-[#10b981] text-[#14171f]'
                : 'border-[#475569] bg-[#14171f]'
            }`}
          >
            {checked && <Check className="w-3 h-3 stroke-[3]" />}
          </span>
          <span
            className={`text-xs truncate transition-colors ${
              checked && !editMode ? 'line-through text-[#64748b]' : 'text-[#e2e8f0]'
            }`}
          >
            {item.text}
          </span>
        </button>

        {editMode && (
          <div className="flex items-center gap-1 flex-shrink-0">
            <button
              type="button"
              onClick={() => onMoveItem(item.id, 'up')}
              className="p-1 text-[#64748b] hover:text-white"
              aria-label="Move up"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onMoveItem(item.id, 'down')}
              className="p-1 text-[#64748b] hover:text-white"
              aria-label="Move down"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => startEditing(item)}
              className="p-1 text-[#64748b] hover:text-[#10b981]"
              aria-label="Edit item"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteItem(item.id)}
              className="p-1 text-[#64748b] hover:text-[#f43f5e]"
              aria-label="Delete item"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="max-w-lg mx-auto pb-16">
      {/* Top Status Strip */}
      <div className="px-3 py-2.5 bg-[#161922] border-b border-[#262a36] flex items-center justify-between">
        <div className="font-mono text-xs tabular-nums">
          <span className="text-white font-bold">{doneCount}</span>
          <span className="text-[#64748b]"> / {totalCount} done today</span>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditMode((prev) => !prev);
            setEditingId(null);
          }}
          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition ${
            editMode
              ? 'bg-[#10b981] border-[#10b981] text-[#14171f]'
              : 'bg-[#1c202a] border-[#262a36] text-[#94a3b8] hover:text-white'
          }`}
        >
          {editMode ? 'Done Editing' : 'Edit List'}
        </button>
      </div>

      {/* Add Item Bar (visible in Edit Mode) */}
      {editMode && (
        <form
          onSubmit={handleAdd}
          className="px-3 py-2.5 bg-[#161922] border-b border-[#262a36] flex items-center gap-2"
        >
          <input
            type="text"
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            placeholder="Add a habit or night task..."
            className="flex-1 min-w-0 h-9 px-2.5 rounded-lg bg-[#14171f] border border-[#262a36] focus:border-[#10b981] focus:outline-none text-xs text-white placeholder-[#64748b] select-text"
          />
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as HabitCategory)}
            className="h-9 px-2 rounded-lg bg-[#1c202a] border border-[#262a36] text-xs text-white"
          >
            <option value="daily">Daily</option>
            <option value="night">Night</option>
          </select>
          <button
            type="submit"
            disabled={!newText.trim()}
            className="h-9 px-3 rounded-lg bg-[#10b981] disabled:bg-[#262a36] disabled:text-[#64748b] text-[#14171f] font-bold text-xs flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </button>
        </form>
      )}

      {/* Night Closing Checklist (10:00 PM) */}
      <section className="mt-3">
        <div className="px-3 py-2 bg-[#161922] border-y border-[#262a36] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Moon className="w-3.5 h-3.5 text-[#38bdf8] flex-shrink-0" />
            <span className="text-[11px] font-mono uppercase tracking-wider text-white font-semibold truncate">
              Night Closing · {reminderSettings.nightTime}
            </span>
            <span className="text-[10px] font-mono text-[#64748b] tabular-nums">
              ({nightDoneCount}/{nightItems.length})
            </span>
          </div>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              type="button"
              onClick={onJumpToMeals}
              className="px-2 py-1 rounded bg-[#1c202a] border border-[#262a36] text-[10px] font-semibold text-[#cbd5e1] hover:text-white flex items-center gap-1"
            >
              <Utensils className="w-3 h-3 text-[#10b981]" />
              Log Meal
            </button>
            <button
              type="button"
              disabled={isSnoozing}
              onClick={handleSnoozeClick}
              className="px-2 py-1 rounded bg-[#1c202a] border border-[#38bdf8]/40 text-[10px] font-semibold text-[#38bdf8] hover:bg-[#38bdf8]/10 flex items-center gap-1 disabled:opacity-50"
            >
              <BellOff className="w-3 h-3" />
              Snooze {reminderSettings.snoozeMinutes || 30}m
            </button>
          </div>
        </div>

        {snoozedTimeLabel && (
          <div className="px-3 py-1.5 bg-[#38bdf8]/10 border-b border-[#38bdf8]/20 text-[11px] font-mono text-[#38bdf8]">
            Night checklist snoozed until {snoozedTimeLabel}
          </div>
        )}

        <div>
          {nightItems.length === 0 ? (
            <div className="px-3 py-3 text-xs text-[#64748b]">
              No night closing items. Tap Edit List to add one.
            </div>
          ) : (
            nightItems.map(renderRow)
          )}
        </div>
      </section>

      {/* Daily Habits Checklist */}
      <section className="mt-4">
        <div className="px-3 py-2 bg-[#161922] border-y border-[#262a36] flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Sun className="w-3.5 h-3.5 text-[#f59e0b]" />
            <span className="text-[11px] font-mono uppercase tracking-wider text-white font-semibold">
              Daily Habits
            </span>
          </div>
          <span className="text-[10px] font-mono text-[#64748b] tabular-nums">
            {dailyItems.filter((i) => todayCompletions[i.id]).length}/{dailyItems.length}
          </span>
        </div>

        <div>
          {dailyItems.length === 0 ? (
            <div className="px-3 py-3 text-xs text-[#64748b]">
              No daily habits. Tap Edit List to add one.
            </div>
          ) : (
            dailyItems.map(renderRow)
          )}
        </div>
      </section>
    </div>
  );
};
