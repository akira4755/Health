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
  Utensils,
  CheckCircle2,
  FileText,
  X,
} from 'lucide-react';
import { HabitCategory, HabitItem, ReminderSettings } from '../types/gym.ts';

export const WRITE_HABIT_ID = 'h_write';

export const DEFAULT_HABIT_ITEMS: HabitItem[] = [
  { id: 'h_gym', text: '30+ min Gym / Full-Body Workout', category: 'daily' },
  { id: 'h_walk', text: '15 min post-meal walk', category: 'daily' },
  { id: 'h_lipcare', text: 'Lipcare', category: 'daily' },
  { id: 'h_vitamins', text: 'Take Vitamins', category: 'daily' },
  { id: 'h_meditate', text: 'Meditate for 15 min', category: 'daily' },
  { id: WRITE_HABIT_ID, text: 'Write 50 words', category: 'daily' },
  { id: 'h_nochess', text: 'No chess', category: 'daily' },
  { id: 'n_meals', text: 'Log all meals for the day', category: 'night' },
  { id: 'n_hair', text: 'Hair topical', category: 'night' },
  { id: 'n_skin', text: 'Night skin topicals', category: 'night' },
  { id: 'n_brush', text: 'Brush teeth at night', category: 'night' },
];

interface ChecklistViewProps {
  items: HabitItem[];
  todayCompletions: Record<string, boolean>;
  todaySubmittedAt?: string;
  todayJournalText: string;
  reminderSettings: ReminderSettings;
  onToggleItem: (id: string) => void;
  onSaveJournal: (text: string) => void;
  onAddItem: (text: string, category: HabitCategory) => void;
  onUpdateItem: (id: string, text: string, category: HabitCategory) => void;
  onDeleteItem: (id: string) => void;
  onMoveItem: (id: string, direction: 'up' | 'down') => void;
  onSubmitDay: () => Promise<void>;
  onJumpToMeals: () => void;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

function formatTimeShort(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
}

export const ChecklistView: React.FC<ChecklistViewProps> = ({
  items,
  todayCompletions,
  todaySubmittedAt,
  todayJournalText,
  reminderSettings,
  onToggleItem,
  onSaveJournal,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  onMoveItem,
  onSubmitDay,
  onJumpToMeals,
}) => {
  const [editMode, setEditMode] = useState(false);
  const [newText, setNewText] = useState('');
  const [newCategory, setNewCategory] = useState<HabitCategory>('daily');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [editingCat, setEditingCat] = useState<HabitCategory>('daily');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 50-word minimum journal modal state
  const [journalModalOpen, setJournalModalOpen] = useState(false);
  const [journalDraft, setJournalDraft] = useState('');

  const dailyItems = items.filter((i) => i.category === 'daily');
  const nightItems = items.filter((i) => i.category === 'night');

  const totalCount = items.length;
  const doneCount = items.filter((i) => todayCompletions[i.id]).length;
  const nightDoneCount = nightItems.filter((i) => todayCompletions[i.id]).length;
  const submittedTimeLabel = formatTimeShort(todaySubmittedAt);

  const isWriteHabit = (item: HabitItem) =>
    item.id === WRITE_HABIT_ID || item.text.toLowerCase().includes('50 words');

  const openJournalModal = () => {
    setJournalDraft(todayJournalText || '');
    setJournalModalOpen(true);
  };

  const handleSaveJournal = () => {
    if (countWords(journalDraft) < 50) return;
    onSaveJournal(journalDraft.trim());
    setJournalModalOpen(false);
  };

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

  const handleSubmitClick = async () => {
    setIsSubmitting(true);
    try {
      await onSubmitDay();
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderRow = (item: HabitItem) => {
    const checked = Boolean(todayCompletions[item.id]);
    const isBeingEdited = editMode && editingId === item.id;
    const isJournalRow = isWriteHabit(item);
    const savedWords = isJournalRow ? countWords(todayJournalText) : 0;

    if (isBeingEdited) {
      return (
        <div
          key={item.id}
          className="px-3.5 py-3 bg-[#1c202a] flex items-center gap-2 border-b border-[#262a36]"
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
            className="flex-1 min-w-0 bg-[#14171f] border border-[#10b981] rounded-lg px-3 py-2 text-sm text-white select-text focus:outline-none"
          />
          <select
            value={editingCat}
            onChange={(e) => setEditingCat(e.target.value as HabitCategory)}
            className="bg-[#14171f] border border-[#262a36] rounded-lg px-2 py-2 text-xs text-[#cbd5e1]"
          >
            <option value="daily">Daily</option>
            <option value="night">Night</option>
          </select>
          <button
            type="button"
            onClick={commitEdit}
            className="px-3 py-2 rounded-lg bg-[#10b981] text-[#14171f] text-xs font-bold"
          >
            Save
          </button>
        </div>
      );
    }

    return (
      <div
        key={item.id}
        className="min-h-[54px] px-3.5 py-2.5 bg-[#1c202a] hover:bg-[#222734] active:bg-[#262c3b] border-b border-[#262a36]/80 flex items-center justify-between gap-3 transition-colors"
      >
        <button
          type="button"
          onClick={() => {
            if (editMode) {
              startEditing(item);
            } else if (isJournalRow) {
              openJournalModal();
            } else {
              onToggleItem(item.id);
            }
          }}
          className="flex-1 min-w-0 flex items-center gap-3.5 text-left py-0.5"
        >
          <span
            className={`w-7 h-7 rounded-md flex-shrink-0 border-2 flex items-center justify-center transition-colors ${
              checked
                ? 'bg-[#10b981] border-[#10b981] text-[#14171f]'
                : 'border-[#475569] bg-[#14171f]'
            }`}
          >
            {checked && <Check className="w-4 h-4 stroke-[3]" />}
          </span>
          <div className="min-w-0 flex-1">
            <span
              className={`text-[15px] font-medium block truncate transition-colors ${
                checked && !editMode ? 'line-through text-[#64748b]' : 'text-[#f1f5f9]'
              }`}
            >
              {item.text}
            </span>
            {isJournalRow && !editMode && (
              <span className="text-xs font-mono text-[#64748b] flex items-center gap-1 mt-0.5">
                <FileText className="w-3 h-3 text-[#10b981]" />
                {savedWords >= 50 ? `${savedWords} words saved · tap to edit` : 'Tap to write (50 word min)'}
              </span>
            )}
          </div>
        </button>

        {editMode && (
          <div className="flex items-center gap-1 flex-shrink-0">
            <button
              type="button"
              onClick={() => onMoveItem(item.id, 'up')}
              className="p-2 text-[#64748b] hover:text-white"
              aria-label="Move up"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onMoveItem(item.id, 'down')}
              className="p-2 text-[#64748b] hover:text-white"
              aria-label="Move down"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => startEditing(item)}
              className="p-2 text-[#64748b] hover:text-[#10b981]"
              aria-label="Edit item"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteItem(item.id)}
              className="p-2 text-[#64748b] hover:text-[#f43f5e]"
              aria-label="Delete item"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    );
  };

  const draftWordCount = countWords(journalDraft);

  return (
    <div className="max-w-lg mx-auto pb-24">
      {/* Top Status Strip */}
      <div className="px-3.5 py-3 bg-[#161922] border-b border-[#262a36] flex items-center justify-between">
        <div className="font-mono text-sm tabular-nums">
          <span className="text-white font-bold">{doneCount}</span>
          <span className="text-[#94a3b8]"> / {totalCount} done</span>
          <span className="text-[11px] text-[#64748b] ml-2">· resets 2 AM</span>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditMode((prev) => !prev);
            setEditingId(null);
          }}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition ${
            editMode
              ? 'bg-[#10b981] border-[#10b981] text-[#14171f]'
              : 'bg-[#1c202a] border-[#262a36] text-[#cbd5e1] hover:text-white'
          }`}
        >
          {editMode ? 'Done Editing' : 'Edit List'}
        </button>
      </div>

      {/* Add Item Bar (visible in Edit Mode) */}
      {editMode && (
        <form
          onSubmit={handleAdd}
          className="px-3.5 py-3 bg-[#161922] border-b border-[#262a36] flex items-center gap-2"
        >
          <input
            type="text"
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            placeholder="Add a habit or night task..."
            className="flex-1 min-w-0 h-11 px-3 rounded-lg bg-[#14171f] border border-[#262a36] focus:border-[#10b981] focus:outline-none text-sm text-white placeholder-[#64748b] select-text"
          />
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as HabitCategory)}
            className="h-11 px-2.5 rounded-lg bg-[#1c202a] border border-[#262a36] text-xs text-white"
          >
            <option value="daily">Daily</option>
            <option value="night">Night</option>
          </select>
          <button
            type="submit"
            disabled={!newText.trim()}
            className="h-11 px-3.5 rounded-lg bg-[#10b981] disabled:bg-[#262a36] disabled:text-[#64748b] text-[#14171f] font-bold text-xs flex items-center gap-1"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
        </form>
      )}

      {/* Daily Habits Checklist */}
      <section className="mt-3">
        <div className="px-3.5 py-2.5 bg-[#161922] border-y border-[#262a36] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sun className="w-4 h-4 text-[#f59e0b]" />
            <span className="text-xs font-mono uppercase tracking-wider text-white font-semibold">
              Daily Habits
            </span>
          </div>
          <span className="text-xs font-mono text-[#94a3b8] tabular-nums">
            {dailyItems.filter((i) => todayCompletions[i.id]).length}/{dailyItems.length}
          </span>
        </div>

        <div>
          {dailyItems.length === 0 ? (
            <div className="px-3.5 py-4 text-sm text-[#64748b]">
              No daily habits. Tap Edit List to add one.
            </div>
          ) : (
            dailyItems.map(renderRow)
          )}
        </div>
      </section>

      {/* Night Closing Checklist (10:00 PM) */}
      <section className="mt-4">
        <div className="px-3.5 py-2.5 bg-[#161922] border-y border-[#262a36] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Moon className="w-4 h-4 text-[#38bdf8] flex-shrink-0" />
            <span className="text-xs font-mono uppercase tracking-wider text-white font-semibold truncate">
              Night Closing · {reminderSettings.nightTime}
            </span>
            <span className="text-xs font-mono text-[#94a3b8] tabular-nums">
              ({nightDoneCount}/{nightItems.length})
            </span>
          </div>
          <button
            type="button"
            onClick={onJumpToMeals}
            className="px-3 py-1.5 rounded-lg bg-[#1c202a] border border-[#262a36] text-xs font-semibold text-[#cbd5e1] hover:text-white flex items-center gap-1.5 flex-shrink-0"
          >
            <Utensils className="w-3.5 h-3.5 text-[#10b981]" />
            Log Meal
          </button>
        </div>

        <div>
          {nightItems.length === 0 ? (
            <div className="px-3.5 py-4 text-sm text-[#64748b]">
              No night closing items. Tap Edit List to add one.
            </div>
          ) : (
            nightItems.map(renderRow)
          )}
        </div>
      </section>

      {/* Prominent Submit Day Button (stops 10-min reminders for tonight) */}
      <div className="px-3.5 pt-5 pb-4">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={handleSubmitClick}
          className={`w-full min-h-[52px] rounded-xl font-bold text-base flex items-center justify-center gap-2 transition active:scale-[0.98] ${
            submittedTimeLabel
              ? 'bg-[#10b981]/15 border border-[#10b981]/50 text-[#10b981]'
              : 'bg-[#10b981] hover:bg-[#059669] text-[#14171f] shadow-lg'
          }`}
        >
          <CheckCircle2 className="w-5 h-5" />
          <span>
            {submittedTimeLabel
              ? `Submitted · ${submittedTimeLabel} (Tap to Update)`
              : 'Submit Day'}
          </span>
        </button>
        <p className="text-center text-xs text-[#64748b] mt-2">
          {submittedTimeLabel
            ? 'Tonight’s 10-minute reminders are off. Resets at 2:00 AM.'
            : `Reminders repeat every 10 min from ${reminderSettings.nightTime} until you tap Submit Day.`}
        </p>
      </div>

      {/* 50-Word Minimum Daily Writing Popup */}
      {journalModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-3 select-text">
          <div className="w-full max-w-lg bg-[#14171f] border border-[#262a36] rounded-2xl flex flex-col shadow-2xl overflow-hidden">
            <div className="px-4 py-3 bg-[#161922] border-b border-[#262a36] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#10b981]" />
                <span className="text-sm font-bold text-white">Write 50 Words</span>
              </div>
              <button
                type="button"
                onClick={() => setJournalModalOpen(false)}
                className="p-1.5 text-[#64748b] hover:text-white"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              <textarea
                rows={7}
                autoFocus
                value={journalDraft}
                onChange={(e) => setJournalDraft(e.target.value)}
                placeholder="Write at least 50 words before sleep—thoughts, reflections, wins, or anything on your mind..."
                className="w-full rounded-xl bg-[#1c202a] border border-[#262a36] focus:border-[#10b981] focus:outline-none p-3 text-sm text-white placeholder-[#64748b] leading-relaxed resize-none"
              />

              <div className="flex items-center justify-between text-xs font-mono">
                <span
                  className={
                    draftWordCount >= 50 ? 'text-[#10b981] font-bold' : 'text-[#f59e0b]'
                  }
                >
                  {draftWordCount} / 50 words
                </span>
                {draftWordCount < 50 && (
                  <span className="text-[#64748b]">{50 - draftWordCount} more to save</span>
                )}
              </div>

              <button
                type="button"
                disabled={draftWordCount < 50}
                onClick={handleSaveJournal}
                className="w-full min-h-[48px] rounded-xl bg-[#10b981] hover:bg-[#059669] disabled:bg-[#262a36] disabled:text-[#64748b] text-[#14171f] font-bold text-sm transition"
              >
                Save &amp; Check Off
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
