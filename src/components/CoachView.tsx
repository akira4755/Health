import React, { useState, useRef, useEffect } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Send,
  X,
  Loader2,
  Check,
  AlertCircle,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import {
  CoachChatMessage,
  DailyNutritionLog,
  MicroTotals,
  UserProfile,
} from '../types/gym.ts';
import { DEFAULT_MICRO_TARGETS } from '../services/driveSync.ts';

interface CoachViewProps {
  profile: UserProfile;
  todayLog: DailyNutritionLog;
  messages: CoachChatMessage[];
  isProcessing: boolean;
  processingLabel: string;
  onSubmitTurn: (input: {
    text: string;
    imageBase64?: string;
    imageMimeType?: string;
  }) => Promise<void>;
  onDeleteMeal?: (mealId: string) => void;
  onUndoTurn?: (userMessageId: string) => string | undefined;
}

interface MicroDisplayDef {
  key: keyof MicroTotals;
  label: string;
  unit: string;
  aliases: string[];
  isUpperLimit?: boolean;
}

const MICRO_DEFS: MicroDisplayDef[] = [
  { key: 'iron_mg', label: 'Iron', unit: 'mg', aliases: ['iron', 'ferritin', 'fe', 'hemoglobin', 'hb'] },
  { key: 'calcium_mg', label: 'Calcium', unit: 'mg', aliases: ['calcium', 'ca'] },
  { key: 'potassium_mg', label: 'Potassium', unit: 'mg', aliases: ['potassium', 'k'] },
  { key: 'magnesium_mg', label: 'Magnesium', unit: 'mg', aliases: ['magnesium', 'mg'] },
  { key: 'zinc_mg', label: 'Zinc', unit: 'mg', aliases: ['zinc', 'zn'] },
  { key: 'vitamin_d_iu', label: 'Vit D', unit: 'IU', aliases: ['vitamin d', 'vit d', 'vitamin_d', '25-oh', 'd3'] },
  { key: 'vitamin_b12_mcg', label: 'Vit B12', unit: 'mcg', aliases: ['vitamin b12', 'vit b12', 'b12', 'vitamin_b12', 'cobalamin'] },
  { key: 'vitamin_c_mg', label: 'Vit C', unit: 'mg', aliases: ['vitamin c', 'vit c', 'vitamin_c', 'ascorbic'] },
  { key: 'folate_mcg', label: 'Folate', unit: 'mcg', aliases: ['folate', 'folic', 'b9'] },
  { key: 'omega3_g', label: 'Omega-3', unit: 'g', aliases: ['omega-3', 'omega 3', 'omega3', 'epa', 'dha', 'triglyceride', 'hdl', 'ldl', 'lipid'] },
  { key: 'sodium_mg', label: 'Sodium', unit: 'mg', aliases: ['sodium', 'na', 'salt', 'bp', 'blood pressure'], isUpperLimit: true },
];

function isMarkerFlagged(def: MicroDisplayDef, flaggedMarkers: string[]): boolean {
  if (!flaggedMarkers || flaggedMarkers.length === 0) return false;
  const lowered = flaggedMarkers.map((m) => m.toLowerCase());
  return lowered.some((flag) =>
    def.aliases.some((alias) => flag.includes(alias) || alias.includes(flag))
  );
}

function formatTimeShort(ts: string): string {
  if (!ts) return '';
  if (/^\d{2}:\d{2}/.test(ts)) return ts.slice(0, 5);
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}

function isSafeHttpsUrl(uri: string): boolean {
  try {
    const parsed = new URL(uri);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Resize and compress a selected image file in memory to JPEG <= 1280px.
 * Returns raw base64 (without prefix) and mimeType. Never saved to storage.
 */
async function compressImageToBase64(
  file: File
): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const maxDim = 1280;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Could not process image.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        URL.revokeObjectURL(objectUrl);

        // Immediately zero out canvas dimensions to release bitmap memory
        canvas.width = 0;
        canvas.height = 0;

        const base64 = dataUrl.replace(/^data:image\/jpeg;base64,/, '');
        resolve({ base64, mimeType: 'image/jpeg' });
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      // Fallback: read directly if browser can't decode into canvas (e.g. some HEIC)
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const commaIdx = result.indexOf(',');
        if (commaIdx === -1) {
          reject(new Error('Failed to read image file.'));
          return;
        }
        resolve({
          base64: result.slice(commaIdx + 1),
          mimeType: file.type || 'image/jpeg',
        });
      };
      reader.onerror = () => reject(new Error('Failed to read image file.'));
      reader.readAsDataURL(file);
    };

    img.src = objectUrl;
  });
}

export const CoachView: React.FC<CoachViewProps> = ({
  profile,
  todayLog,
  messages,
  isProcessing,
  processingLabel,
  onSubmitTurn,
  onDeleteMeal,
  onUndoTurn,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [inputText, setInputText] = useState('');
  const [pendingPhoto, setPendingPhoto] = useState<{
    base64: string;
    mimeType: string;
    label: string;
  } | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const threadEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, [inputText]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isProcessing]);

  const totals = todayLog.totals.macros;
  const microTotals = todayLog.totals.micros;
  const targets = profile.daily_targets;
  const microTargets = {
    ...DEFAULT_MICRO_TARGETS,
    ...(targets.micros || {}),
  };

  const flaggedMarkers = profile.baseline_labs?.flagged_markers || [];

  // Place flagged lab markers at the top of micronutrients list
  const orderedMicros = [...MICRO_DEFS].sort((a, b) => {
    const aFlag = isMarkerFlagged(a, flaggedMarkers) ? 0 : 1;
    const bFlag = isMarkerFlagged(b, flaggedMarkers) ? 0 : 1;
    return aFlag - bFlag;
  });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input immediately so same photo can be re-picked if cancelled
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (!file) return;

    setPhotoError(null);
    if (!file.type.startsWith('image/')) {
      setPhotoError('Please choose an image file.');
      return;
    }

    try {
      const { base64, mimeType } = await compressImageToBase64(file);
      setPendingPhoto({
        base64,
        mimeType,
        label: file.name ? file.name.slice(0, 24) : 'Meal photo',
      });
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Failed to load photo.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isProcessing) return;

    const trimmed = inputText.trim();
    if (!trimmed && !pendingPhoto) return;

    // Capture ephemeral photo data and purge from component state IMMEDIATELY
    const photoToSend = pendingPhoto;
    setPendingPhoto(null);
    setInputText('');
    setPhotoError(null);

    await onSubmitTurn({
      text: trimmed,
      imageBase64: photoToSend?.base64,
      imageMimeType: photoToSend?.mimeType,
    });
  };

  const kcalCurrent = Math.round(totals.calories_kcal).toLocaleString('en-US');
  const kcalTarget = Math.round(targets.calories_kcal).toLocaleString('en-US');

  return (
    <div className="flex flex-col flex-1 min-h-0 h-full bg-[#14171f] text-[#e2e8f0]">
      {/* Pinned Top Strip (36px compact bar, tabular-nums) */}
      <div className="flex-shrink-0 border-b border-[#262a36] bg-[#161922] relative z-20">
        <button
          type="button"
          onClick={() => setDrawerOpen((prev) => !prev)}
          className="w-full h-9 px-3 flex items-center justify-between text-[11px] font-mono tabular-nums text-[#cbd5e1] hover:bg-[#1c202a] transition-colors"
          aria-expanded={drawerOpen}
        >
          <div className="flex items-center gap-1.5 min-w-0 truncate">
            <span className="text-white font-bold">{kcalCurrent}</span>
            <span className="text-[#64748b]">/ {kcalTarget} kcal</span>
            <span className="text-[#394050]">·</span>
            <span>
              <span className="text-[#64748b]">P</span>{' '}
              <span className="text-[#10b981] font-semibold">{Math.round(totals.protein_g)}g</span>
            </span>
            <span className="text-[#394050]">·</span>
            <span>
              <span className="text-[#64748b]">C</span>{' '}
              <span className="text-[#cbd5e1]">{Math.round(totals.carbs_g)}g</span>
            </span>
            <span className="text-[#394050]">·</span>
            <span>
              <span className="text-[#64748b]">F</span>{' '}
              <span className="text-[#cbd5e1]">{Math.round(totals.fat_g)}g</span>
            </span>
          </div>
          <span className="text-[#64748b] flex-shrink-0 ml-2">
            {drawerOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </span>
        </button>

        {/* Expandable Compact Drawer: Today's Logged Meals + Key Micronutrients */}
        {drawerOpen && (
          <div className="border-t border-[#262a36] bg-[#14171f] max-h-[65vh] overflow-y-auto divide-y divide-[#262a36] select-text">
            {/* Macro target breakdown bar */}
            <div className="px-3 py-2 bg-[#161922] grid grid-cols-4 gap-2 text-[10px] font-mono tabular-nums">
              <div>
                <span className="text-[#64748b] block">Protein</span>
                <span className="text-[#10b981] font-semibold">
                  {Math.round(totals.protein_g)} / {targets.protein_g}g
                </span>
              </div>
              <div>
                <span className="text-[#64748b] block">Carbs</span>
                <span className="text-[#e2e8f0]">
                  {Math.round(totals.carbs_g)} / {targets.carbs_g}g
                </span>
              </div>
              <div>
                <span className="text-[#64748b] block">Fat</span>
                <span className="text-[#e2e8f0]">
                  {Math.round(totals.fat_g)} / {targets.fat_g}g
                </span>
              </div>
              <div>
                <span className="text-[#64748b] block">Fiber</span>
                <span className="text-[#e2e8f0]">
                  {Math.round(totals.fiber_g)} / {targets.fiber_g || 30}g
                </span>
              </div>
            </div>

            {/* 1. Today's Logged Meals (Text-only) */}
            <div>
              <div className="h-6 px-3 flex items-center justify-between bg-[#14171f] border-b border-[#262a36] text-[10px] font-mono uppercase tracking-wider text-[#64748b]">
                <span>Today&apos;s Meals</span>
                <span>{todayLog.meals.length}</span>
              </div>

              {todayLog.meals.length === 0 ? (
                <div className="px-3 py-2.5 text-[11px] text-[#64748b]">
                  No meals logged today.
                </div>
              ) : (
                <div className="divide-y divide-[#262a36]/70">
                  {todayLog.meals.map((meal) => (
                    <div
                      key={meal.id}
                      className="px-3 py-1.5 bg-[#1c202a] flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 flex items-baseline gap-1.5">
                        {meal.timestamp && (
                          <span className="text-[10px] font-mono text-[#64748b] flex-shrink-0">
                            {formatTimeShort(meal.timestamp)}
                          </span>
                        )}
                        <span className="text-[#e2e8f0] font-medium truncate">
                          {meal.name}
                        </span>
                      </div>
                      <div className="flex-shrink-0 flex items-center gap-2 font-mono text-[10px] tabular-nums text-[#94a3b8]">
                        <div>
                          <span className="text-white font-semibold">{Math.round(meal.macros.calories_kcal)}</span>
                          <span className="text-[#64748b]"> · </span>
                          <span className="text-[#10b981]">P{Math.round(meal.macros.protein_g)}</span>
                          <span className="text-[#64748b]"> </span>
                          <span>C{Math.round(meal.macros.carbs_g)}</span>
                          <span className="text-[#64748b]"> </span>
                          <span>F{Math.round(meal.macros.fat_g)}</span>
                        </div>
                        {onDeleteMeal && (
                          <button
                            type="button"
                            onClick={() => onDeleteMeal(meal.id)}
                            className="text-[#64748b] hover:text-[#f43f5e] p-0.5 transition"
                            aria-label="Delete meal"
                            title="Delete meal"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 2. Today's Key Micronutrients */}
            <div>
              <div className="h-6 px-3 flex items-center justify-between bg-[#14171f] border-b border-[#262a36] text-[10px] font-mono uppercase tracking-wider text-[#64748b]">
                <span>Micronutrients</span>
                {flaggedMarkers.length > 0 && (
                  <span className="text-[#f59e0b]">Lab Flags First</span>
                )}
              </div>

              <div className="p-2.5 grid grid-cols-2 gap-x-3 gap-y-2 bg-[#161922]">
                {orderedMicros.map((def) => {
                  const val = microTotals[def.key] || 0;
                  const target = microTargets[def.key] || 1;
                  const pct = Math.min(100, Math.round((val / target) * 100));
                  const flagged = isMarkerFlagged(def, flaggedMarkers);
                  const overLimit = def.isUpperLimit && val > target;

                  return (
                    <div key={def.key} className="space-y-1">
                      <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
                        <span className="flex items-center gap-1 text-[#cbd5e1] truncate">
                          {flagged && (
                            <span
                              className="inline-block w-1.5 h-1.5 rounded-full bg-[#f59e0b] flex-shrink-0"
                              title="Flagged in baseline labs"
                            />
                          )}
                          <span className={flagged ? 'text-white font-semibold' : ''}>
                            {def.label}
                          </span>
                        </span>
                        <span className={overLimit ? 'text-[#f43f5e]' : 'text-[#94a3b8]'}>
                          {val}/{target}
                          <span className="text-[#64748b] ml-0.5">{def.unit}</span>
                        </span>
                      </div>
                      <div className="h-1 w-full bg-[#262a36] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            overLimit
                              ? 'bg-[#f43f5e]'
                              : flagged
                              ? 'bg-[#f59e0b]'
                              : 'bg-[#10b981]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Minimal Utilitarian Chat Thread */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5 select-text">
        {messages.length === 0 && !isProcessing && (
          <div className="border border-[#262a36] bg-[#1c202a] rounded-lg p-3 space-y-1.5 text-xs text-[#94a3b8]">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#64748b]">
              Coach Ready
            </div>
            <p className="leading-relaxed">
              Type what you ate or snap a meal photo to log macros &amp; micros.
              Log sleep, soreness, or mood, or ask about today&apos;s targets.
            </p>
          </div>
        )}

        {messages.map((msg) => {
          if (msg.role === 'user') {
            return (
              <div key={msg.id} className="flex justify-end items-end gap-1.5">
                {onUndoTurn && !isProcessing && (
                  <button
                    type="button"
                    onClick={() => {
                      const restored = onUndoTurn(msg.id);
                      if (restored !== undefined) {
                        setInputText(restored);
                        textareaRef.current?.focus();
                      }
                    }}
                    className="p-1.5 rounded-md text-[#64748b] hover:text-white hover:bg-[#1c202a] transition flex-shrink-0"
                    title="Undo this message"
                    aria-label="Undo this message"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
                <div className="max-w-[85%] bg-[#222734] border border-[#2f3545] rounded-lg px-3 py-2 text-xs text-[#f1f5f9]">
                  {msg.hadPhoto && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[#10b981] bg-[#14171f] border border-[#262a36] px-1.5 py-0.5 rounded mb-1 mr-1.5">
                      <Camera className="w-2.5 h-2.5" />
                      Photo
                    </span>
                  )}
                  {msg.text && <div className="whitespace-pre-wrap leading-relaxed">{msg.text}</div>}
                </div>
              </div>
            );
          }

          // Assistant: Meal Receipt Card
          if (msg.intent === 'meal_log' && msg.meal) {
            const meal = msg.meal;
            return (
              <div
                key={msg.id}
                className="bg-[#1c202a] border border-[#262a36] rounded-lg overflow-hidden text-xs"
              >
                {/* Receipt Header */}
                <div className="px-3 py-2 bg-[#161922] border-b border-[#262a36] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">{meal.name}</div>
                    <div className="font-mono text-[11px] tabular-nums text-[#10b981] font-semibold mt-0.5">
                      +{Math.round(meal.macros.calories_kcal)} kcal · P {meal.macros.protein_g}g · C{' '}
                      {meal.macros.carbs_g}g · F {meal.macros.fat_g}g
                    </div>
                  </div>
                  <span
                    className={`flex-shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono text-[10px] border ${
                      msg.driveSynced === 'synced'
                        ? 'bg-[#10b981]/10 border-[#10b981]/30 text-[#10b981]'
                        : msg.driveSynced === 'error'
                        ? 'bg-[#f43f5e]/10 border-[#f43f5e]/30 text-[#f43f5e]'
                        : 'bg-[#14171f] border-[#262a36] text-[#64748b]'
                    }`}
                  >
                    <Check className="w-2.5 h-2.5" />
                    {msg.driveSynced === 'synced'
                      ? 'Drive'
                      : msg.driveSynced === 'error'
                      ? 'Local only'
                      : 'Logged'}
                  </span>
                </div>

                {/* Identified Items & Portions */}
                {meal.items.length > 0 && (
                  <div className="divide-y divide-[#262a36]/70">
                    {meal.items.map((it, idx) => (
                      <div
                        key={idx}
                        className="px-3 py-1.5 flex items-baseline justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <span className="text-[#e2e8f0]">{it.name}</span>
                          <span className="text-[#64748b] ml-1.5 text-[11px]">{it.portion}</span>
                        </div>
                        {it.macros?.calories_kcal !== undefined && (
                          <span className="flex-shrink-0 font-mono text-[10px] tabular-nums text-[#94a3b8]">
                            {Math.round(it.macros.calories_kcal)} kcal
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Secondary Macro Strip (Fiber / Sat Fat / Sugar / Sodium) */}
                <div className="px-3 py-1.5 bg-[#161922]/60 border-t border-[#262a36] flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-[10px] tabular-nums text-[#64748b]">
                  <span>Fiber {meal.macros.fiber_g}g</span>
                  <span>SatF {meal.macros.saturated_fat_g}g</span>
                  <span>Sugar {meal.macros.sugar_g}g</span>
                  <span>Na {Math.round(meal.micros.sodium_mg)}mg</span>
                </div>

                {/* Encouraging Coach Comment */}
                {msg.text && (
                  <div className="px-3 py-2.5 border-t border-[#262a36] bg-[#10b981]/8 text-xs text-[#e2e8f0] leading-relaxed">
                    {msg.text}
                  </div>
                )}

                {/* Micro Highlights (2-3 notable callouts) */}
                {meal.micro_highlights && meal.micro_highlights.length > 0 && (
                  <div className="px-3 py-2 border-t border-[#262a36] space-y-1">
                    {meal.micro_highlights.map((hl, i) => (
                      <div key={i} className="text-[11px] text-[#94a3b8] flex items-start gap-1.5">
                        <span className="text-[#10b981] font-mono leading-tight">·</span>
                        <span className="leading-snug">{hl}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Optional Grounding Sources */}
                {meal.sources && meal.sources.length > 0 && (
                  <div className="px-3 py-1.5 border-t border-[#262a36] bg-[#14171f]/60 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[10px] text-[#64748b]">
                    {meal.sources
                      .filter((s) => isSafeHttpsUrl(s.uri))
                      .map((s, idx) => (
                        <a
                          key={idx}
                          href={s.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-[#94a3b8] underline underline-offset-2 truncate max-w-[160px]"
                        >
                          {s.title}
                        </a>
                      ))}
                  </div>
                )}
              </div>
            );
          }

          // Assistant: Error, Note/Symptom, or Coach Question Reply
          return (
            <div
              key={msg.id}
              className={`rounded-lg px-3 py-2 border text-xs leading-relaxed ${
                msg.error
                  ? 'bg-[#2a161b] border-[#f43f5e]/40 text-[#fda4af]'
                  : 'bg-[#1c202a] border-[#262a36] text-[#e2e8f0]'
              }`}
            >
              {msg.noteLogged && (
                <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] text-[#10b981]">
                  <Check className="w-3 h-3" />
                  <span>
                    Note logged{msg.driveSynced === 'synced' ? ' to Drive' : ' locally'}
                  </span>
                </div>
              )}
              {msg.error && (
                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider mb-1 text-[#f43f5e]">
                  <AlertCircle className="w-3 h-3" />
                  <span>Error</span>
                </div>
              )}
              <div className="whitespace-pre-wrap">{msg.text}</div>
            </div>
          );
        })}

        {isProcessing && (
          <div className="bg-[#1c202a] border border-[#262a36] rounded-lg px-3 py-2 flex items-center gap-2 text-xs text-[#94a3b8] font-mono">
            <Loader2 className="w-3.5 h-3.5 text-[#10b981] animate-spin flex-shrink-0" />
            <span>{processingLabel || 'Processing...'}</span>
          </div>
        )}

        <div ref={threadEndRef} />
      </div>

      {/* Bottom Input Bar */}
      <form
        onSubmit={handleSubmit}
        className="flex-shrink-0 border-t border-[#262a36] bg-[#161922] px-2.5 py-2 safe-area-bottom"
      >
        {/* Pending Photo Indicator (No persisted preview; purged immediately on send) */}
        {(pendingPhoto || photoError) && (
          <div className="mb-1.5 flex items-center justify-between px-2 py-1 rounded bg-[#1c202a] border border-[#262a36] text-[11px]">
            {photoError ? (
              <span className="text-[#f43f5e]">{photoError}</span>
            ) : (
              <span className="flex items-center gap-1.5 text-[#10b981] font-mono truncate">
                <Camera className="w-3 h-3 flex-shrink-0" />
                <span className="truncate">Photo ready ({pendingPhoto?.label})</span>
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setPendingPhoto(null);
                setPhotoError(null);
              }}
              className="text-[#64748b] hover:text-white p-0.5 ml-2"
              aria-label="Remove photo"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-2">
          {/* Hidden Camera / Photo Input */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Camera Button */}
          <button
            type="button"
            disabled={isProcessing}
            onClick={() => fileInputRef.current?.click()}
            className={`w-10 h-10 flex-shrink-0 rounded-lg border flex items-center justify-center transition ${
              pendingPhoto
                ? 'bg-[#10b981]/15 border-[#10b981]/50 text-[#10b981]'
                : 'bg-[#1c202a] border-[#262a36] text-[#94a3b8] hover:text-white active:bg-[#262a36]'
            } disabled:opacity-40`}
            aria-label="Upload meal photo"
            title="Capture or upload meal photo"
          >
            <Camera className="w-4 h-4" />
          </button>

          {/* Multi-line Textarea (Enter inserts newline; tap Send button to submit) */}
          <textarea
            ref={textareaRef}
            rows={1}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Log meal, mood, soreness, or ask..."
            disabled={isProcessing}
            className="flex-1 min-w-0 min-h-[44px] max-h-[120px] py-2.5 px-3.5 rounded-lg bg-[#14171f] border border-[#262a36] focus:border-[#10b981] focus:outline-none text-sm text-white placeholder-[#64748b] select-text resize-none leading-snug disabled:opacity-50"
          />

          {/* Send Button */}
          <button
            type="submit"
            disabled={isProcessing || (!inputText.trim() && !pendingPhoto)}
            className="w-11 h-11 flex-shrink-0 rounded-lg bg-[#10b981] hover:bg-[#059669] disabled:bg-[#262a36] disabled:text-[#64748b] text-[#14171f] flex items-center justify-center transition active:scale-95"
            aria-label="Send"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
};
