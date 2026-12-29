import React, { useState, useRef } from 'react';
import {
  GymState,
  ExerciseDefinition,
  PrimaryMuscle,
  DriveSyncConfig,
  SyncStatus,
} from '../types/gym.ts';
import { EQUIPMENT_CATEGORIES, MUSCLE_GROUPS_LIST } from '../data/masterCatalog.ts';
import { isDriveConfigured } from '../services/driveSync.ts';
import {
  X,
  Plus,
  Trash2,
  FileSpreadsheet,
  FileJson,
  Upload,
  RefreshCw,
  Cloud,
  Eye,
  EyeOff,
  Check,
  Download,
  Copy,
} from 'lucide-react';
import type { PWAInstallState } from '../hooks/usePWAInstall.ts';

interface MenuSheetProps {
  gymState: GymState;
  driveConfig: DriveSyncConfig;
  serverDriveConfigured: boolean;
  syncStatus: SyncStatus;
  onSaveDriveConfig: (config: DriveSyncConfig) => void;
  onSyncNow: (overrideConfig?: DriveSyncConfig) => Promise<void>;
  onUpdateSchedule: (scheduleId: string, exerciseIds: string[]) => void;
  onAddCustomExercise: (exercise: ExerciseDefinition) => void;
  onRestoreState: (state: GymState) => void;
  pwaInstall: PWAInstallState;
  onClose: () => void;
}

type MenuSection = 'drive_sync' | 'install' | 'schedule' | 'custom_exercise' | 'backup';

export const MenuSheet: React.FC<MenuSheetProps> = ({
  gymState,
  driveConfig,
  serverDriveConfigured,
  syncStatus,
  onSaveDriveConfig,
  onSyncNow,
  onUpdateSchedule,
  onAddCustomExercise,
  onRestoreState,
  pwaInstall,
  onClose,
}) => {
  const [activeSection, setActiveSection] = useState<MenuSection>('drive_sync');
  const [selectedScheduleId, setSelectedScheduleId] = useState<string>('mon');
  const [notice, setNotice] = useState<{ text: string; isError?: boolean } | null>(null);

  // Drive Sync form state
  const [webAppUrl, setWebAppUrl] = useState(driveConfig.webAppUrl);
  const [secretToken, setSecretToken] = useState(driveConfig.secretToken);
  const [showToken, setShowToken] = useState(false);

  // Custom exercise form state
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState<string>('dumbbells');
  const [customMuscle, setCustomMuscle] = useState<PrimaryMuscle>('Chest');
  const [customUnit, setCustomUnit] = useState<'kg' | 'reps' | 'sec' | 'min'>('kg');
  const [customW1, setCustomW1] = useState('20');
  const [customW2, setCustomW2] = useState('25');
  const [customW3, setCustomW3] = useState('30');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const currentSchedule = gymState.schedules[selectedScheduleId];
  const allExercises = Object.values(gymState.masterExercises);

  // Add exercise to schedule
  const [exerciseToAdd, setExerciseToAdd] = useState<string>('');

  const showNotice = (text: string, isError = false) => {
    setNotice({ text, isError });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  };

  const handleSaveDrive = (e: React.FormEvent) => {
    e.preventDefault();
    const nextConfig: DriveSyncConfig = {
      webAppUrl: webAppUrl.trim(),
      secretToken: secretToken.trim(),
    };
    if (nextConfig.webAppUrl && !nextConfig.webAppUrl.startsWith('https://')) {
      showNotice('Apps Script URL must start with https://', true);
      return;
    }
    onSaveDriveConfig(nextConfig);
    showNotice('Drive Sync settings saved.');
  };

  const handleSyncButton = async () => {
    const nextConfig: DriveSyncConfig = {
      webAppUrl: webAppUrl.trim(),
      secretToken: secretToken.trim(),
    };
    if (!isDriveConfigured(nextConfig, serverDriveConfigured)) {
      showNotice('Enter a valid HTTPS Web App URL and Secret Token, or set server secrets.', true);
      return;
    }
    onSaveDriveConfig(nextConfig);
    await onSyncNow(nextConfig);
  };

  const handleAddExerciseToSchedule = () => {
    if (!exerciseToAdd || !currentSchedule) return;
    if (currentSchedule.exerciseIds.includes(exerciseToAdd)) return;
    onUpdateSchedule(currentSchedule.id, [...currentSchedule.exerciseIds, exerciseToAdd]);
    setExerciseToAdd('');
  };

  const handleRemoveExerciseFromSchedule = (idToRemove: string) => {
    if (!currentSchedule) return;
    onUpdateSchedule(
      currentSchedule.id,
      currentSchedule.exerciseIds.filter((id) => id !== idToRemove)
    );
  };

  const handleSaveCustomExercise = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;

    const id = `custom_${Date.now()}`;
    const newEx: ExerciseDefinition = {
      id,
      name: customName.trim(),
      equipmentCategoryId: customCategory,
      equipmentName: EQUIPMENT_CATEGORIES.find((c) => c.id === customCategory)?.name || 'Custom',
      primaryMuscle: customMuscle,
      unit: customUnit,
      stepIncrement: customUnit === 'kg' ? (customCategory === 'dumbbells' ? 2.5 : 5) : 1,
      defaultWeights: [
        parseFloat(customW1) || 0,
        parseFloat(customW2) || 0,
        parseFloat(customW3) || 0,
      ],
      defaultRepScheme: '15/10/5',
    };

    onAddCustomExercise(newEx);
    setCustomName('');
    showNotice(`Added: ${newEx.name}`);
  };

  // Export CSV
  const handleExportCSV = () => {
    const rows: string[] = [];
    rows.push(['Day', 'Exercise', 'Equipment', 'Values', 'Unit', 'Muscle'].join(','));

    Object.values(gymState.schedules).forEach((sch) => {
      sch.exerciseIds.forEach((exId) => {
        const ex = gymState.masterExercises[exId];
        if (ex) {
          rows.push(
            [
              `"${sch.name}"`,
              `"${ex.name.replace(/"/g, '""')}"`,
              `"${ex.equipmentName}"`,
              `"${ex.defaultWeights.join('/')}"`,
              ex.unit,
              `"${ex.primaryMuscle}"`,
            ].join(',')
          );
        }
      });
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + encodeURIComponent(rows.join('\n'));
    const anchor = document.createElement('a');
    anchor.href = csvContent;
    anchor.download = `gym-backup-${gymState.lastDateKey}.csv`;
    anchor.click();
    anchor.remove();
  };

  // Export JSON
  const handleExportJSON = () => {
    const dataStr =
      'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(gymState, null, 2));
    const anchor = document.createElement('a');
    anchor.href = dataStr;
    anchor.download = `gym-backup-${gymState.lastDateKey}.json`;
    anchor.click();
    anchor.remove();
  };

  // Import JSON
  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (!parsed.masterExercises || !parsed.schedules) {
          throw new Error('Invalid Gym backup format.');
        }
        onRestoreState(parsed);
        showNotice('Backup restored.');
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Import failed';
        showNotice(msg, true);
      }
    };
    reader.readAsText(file);
  };

  const syncDotClass =
    syncStatus.state === 'synced'
      ? 'bg-[#10b981]'
      : syncStatus.state === 'syncing'
      ? 'bg-[#38bdf8] animate-pulse'
      : syncStatus.state === 'error'
      ? 'bg-[#f43f5e]'
      : 'bg-[#64748b]';

  const syncLabel =
    syncStatus.state === 'synced'
      ? `Synced${syncStatus.lastSyncedAt ? ` · ${syncStatus.lastSyncedAt}` : ''}`
      : syncStatus.state === 'syncing'
      ? 'Syncing...'
      : syncStatus.state === 'error'
      ? syncStatus.message || 'Sync error (using local)'
      : syncStatus.state === 'idle'
      ? 'Configured'
      : 'Not configured (local only)';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-3 animate-in fade-in select-none">
      <div className="w-full max-w-lg bg-[#14171f] border border-[#262a36] rounded-2xl flex flex-col max-h-[90vh] text-[#e2e8f0] shadow-2xl">
        {/* Top Header */}
        <div className="h-12 px-4 flex items-center justify-between border-b border-[#262a36] bg-[#161922] rounded-t-2xl flex-shrink-0">
          <span className="text-xs font-bold uppercase tracking-wider text-white">
            Options
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-[#64748b] hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section Navigation Tabs (Drive Sync replaces old AI tab) */}
        <div className="flex border-b border-[#262a36] bg-[#161922] text-xs font-semibold overflow-x-auto no-scrollbar flex-shrink-0">
          <button
            type="button"
            onClick={() => setActiveSection('drive_sync')}
            className={`px-3 py-2.5 whitespace-nowrap transition ${
              activeSection === 'drive_sync'
                ? 'text-white border-b-2 border-[#10b981] bg-[#14171f]'
                : 'text-[#64748b] hover:text-[#94a3b8]'
            }`}
          >
            Drive Sync
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('install')}
            className={`px-3 py-2.5 whitespace-nowrap transition ${
              activeSection === 'install'
                ? 'text-white border-b-2 border-[#10b981] bg-[#14171f]'
                : 'text-[#64748b] hover:text-[#94a3b8]'
            }`}
          >
            Install
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('schedule')}
            className={`px-3 py-2.5 whitespace-nowrap transition ${
              activeSection === 'schedule'
                ? 'text-white border-b-2 border-[#10b981] bg-[#14171f]'
                : 'text-[#64748b] hover:text-[#94a3b8]'
            }`}
          >
            Edit Schedule
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('custom_exercise')}
            className={`px-3 py-2.5 whitespace-nowrap transition ${
              activeSection === 'custom_exercise'
                ? 'text-white border-b-2 border-[#10b981] bg-[#14171f]'
                : 'text-[#64748b] hover:text-[#94a3b8]'
            }`}
          >
            + Custom
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('backup')}
            className={`px-3 py-2.5 whitespace-nowrap transition ${
              activeSection === 'backup'
                ? 'text-white border-b-2 border-[#10b981] bg-[#14171f]'
                : 'text-[#64748b] hover:text-[#94a3b8]'
            }`}
          >
            Backup
          </button>
        </div>

        {/* Inline Notice Banner */}
        {notice && (
          <div
            className={`mx-4 mt-3 px-3 py-2 rounded-lg border text-xs flex items-center gap-2 ${
              notice.isError
                ? 'bg-[#2a161b] border-[#f43f5e]/40 text-[#fda4af]'
                : 'bg-[#10b981]/10 border-[#10b981]/30 text-[#10b981]'
            }`}
          >
            <Check className="w-3.5 h-3.5 flex-shrink-0" />
            <span>{notice.text}</span>
          </div>
        )}

        {/* Section Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* 1. GOOGLE DRIVE SYNC */}
          {activeSection === 'drive_sync' && (
            <form onSubmit={handleSaveDrive} className="space-y-3 select-text">
              {/* Subtle Sync Status Bar */}
              <div className="px-3 py-2 rounded-xl bg-[#161922] border border-[#262a36] flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-2 h-2 rounded-full flex-shrink-0 ${syncDotClass}`} />
                  <span className="text-[#94a3b8] font-mono text-[11px] truncate">
                    {syncLabel}
                  </span>
                </div>
                <Cloud className="w-3.5 h-3.5 text-[#64748b] flex-shrink-0" />
              </div>

              {serverDriveConfigured && (
                <div className="px-3 py-2 rounded-lg bg-[#10b981]/10 border border-[#10b981]/30 text-[11px] text-[#10b981]">
                  Server secrets active (`APPS_SCRIPT_URL` &amp; `APPS_SCRIPT_SECRET`). Leave fields blank to use server defaults.
                </div>
              )}

              <div>
                <label className="text-[11px] font-semibold text-[#64748b] block mb-1">
                  Apps Script Web App URL
                </label>
                <input
                  type="url"
                  placeholder="https://script.google.com/macros/s/.../exec"
                  value={webAppUrl}
                  onChange={(e) => setWebAppUrl(e.target.value)}
                  className="w-full bg-[#1c202a] border border-[#262a36] focus:border-[#10b981] focus:outline-none rounded-lg px-3 py-2 text-xs text-white font-mono"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-[#64748b] block mb-1">
                  Secret Token
                </label>
                <div className="relative">
                  <input
                    type={showToken ? 'text' : 'password'}
                    placeholder="Enter shared secret token"
                    value={secretToken}
                    onChange={(e) => setSecretToken(e.target.value)}
                    className="w-full bg-[#1c202a] border border-[#262a36] focus:border-[#10b981] focus:outline-none rounded-lg pl-3 pr-9 py-2 text-xs text-white font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken((prev) => !prev)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#64748b] hover:text-white p-1"
                    aria-label={showToken ? 'Hide token' : 'Show token'}
                  >
                    {showToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="submit"
                  className="min-h-[40px] rounded-xl bg-[#1c202a] hover:bg-[#262a36] border border-[#262a36] text-xs font-semibold text-white transition"
                >
                  Save Settings
                </button>
                <button
                  type="button"
                  onClick={handleSyncButton}
                  disabled={syncStatus.state === 'syncing'}
                  className="min-h-[40px] rounded-xl bg-[#10b981] hover:bg-[#059669] disabled:opacity-50 text-xs font-bold text-[#14171f] flex items-center justify-center gap-1.5 transition active:scale-95"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${
                      syncStatus.state === 'syncing' ? 'animate-spin' : ''
                    }`}
                  />
                  <span>Sync Now</span>
                </button>
              </div>
            </form>
          )}

          {/* 1B. INSTALL ON PHONE */}
          {activeSection === 'install' && (
            <div className="space-y-3 text-xs">
              {pwaInstall.isInstalled ? (
                <div className="px-3 py-3 rounded-xl bg-[#10b981]/10 border border-[#10b981]/30 text-[#10b981] flex items-center gap-2">
                  <Check className="w-4 h-4 flex-shrink-0" />
                  <span>Gym is installed as a standalone app on this device.</span>
                </div>
              ) : pwaInstall.isInstallable ? (
                <button
                  type="button"
                  onClick={async () => {
                    const accepted = await pwaInstall.install();
                    if (accepted) showNotice('Installing Gym...');
                  }}
                  className="w-full min-h-[44px] rounded-xl bg-[#10b981] hover:bg-[#059669] text-[#14171f] font-bold text-xs flex items-center justify-center gap-2 transition active:scale-98"
                >
                  <Download className="w-4 h-4" />
                  <span>Install Gym App</span>
                </button>
              ) : pwaInstall.isInIframe ? (
                <div className="space-y-2.5">
                  <div className="px-3 py-2.5 rounded-xl bg-[#161922] border border-[#262a36] text-[#94a3b8] leading-relaxed">
                    You are viewing Gym inside AI Studio. Installing from this frame installs AI Studio instead. Open the deployed standalone URL directly in Chrome to install Gym.
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(window.location.href);
                        showNotice('App URL copied.');
                      } catch {
                        showNotice('Copy failed — use the Deploy link.', true);
                      }
                    }}
                    className="w-full min-h-[40px] rounded-xl bg-[#1c202a] hover:bg-[#262a36] border border-[#262a36] text-white font-semibold flex items-center justify-center gap-2 transition"
                  >
                    <Copy className="w-3.5 h-3.5 text-[#10b981]" />
                    <span>Copy Current App URL</span>
                  </button>
                </div>
              ) : pwaInstall.isIOS ? (
                <div className="px-3 py-2.5 rounded-xl bg-[#161922] border border-[#262a36] text-[#94a3b8] leading-relaxed">
                  1. Tap Safari&apos;s <span className="text-white font-semibold">Share</span> button.
                  <br />
                  2. Tap <span className="text-white font-semibold">Add to Home Screen</span>.
                </div>
              ) : (
                <div className="px-3 py-2.5 rounded-xl bg-[#161922] border border-[#262a36] text-[#94a3b8] leading-relaxed">
                  Open Chrome&apos;s <span className="text-white font-semibold">⋮</span> menu and tap{' '}
                  <span className="text-white font-semibold">Install app</span> or{' '}
                  <span className="text-white font-semibold">Add to Home screen</span>.
                </div>
              )}
            </div>
          )}

          {/* 2. EDIT WEEKLY SCHEDULE */}
          {activeSection === 'schedule' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#94a3b8]">Select Schedule:</span>
                <select
                  value={selectedScheduleId}
                  onChange={(e) => setSelectedScheduleId(e.target.value)}
                  className="bg-[#1c202a] border border-[#262a36] text-white text-xs rounded-lg px-2 py-1 font-semibold"
                >
                  <option value="mon">Monday (Chest &amp; Back)</option>
                  <option value="tue">Tuesday (Shoulders &amp; Triceps)</option>
                  <option value="wed">Wednesday (Abs, Forearms &amp; Traps)</option>
                  <option value="thu">Thursday (Back &amp; Biceps)</option>
                  <option value="fri">Friday (Legs &amp; Chest Touch-up)</option>
                  <option value="wfh">Home Mode (Indoor Routine)</option>
                </select>
              </div>

              {/* Add exercise selector from catalog */}
              <div className="flex gap-2 pt-2">
                <select
                  value={exerciseToAdd}
                  onChange={(e) => setExerciseToAdd(e.target.value)}
                  className="flex-1 bg-[#1c202a] border border-[#262a36] text-white text-xs rounded-lg px-2 py-2"
                >
                  <option value="">-- Add Exercise from Catalog --</option>
                  {allExercises.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} ({e.equipmentName})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddExerciseToSchedule}
                  disabled={!exerciseToAdd}
                  className="px-3 rounded-lg bg-[#10b981] text-[#14171f] font-bold text-xs disabled:opacity-40"
                >
                  Add
                </button>
              </div>

              {/* Assigned exercises list */}
              <div className="divide-y divide-[#262a36] bg-[#161922] rounded-xl border border-[#262a36] overflow-hidden">
                {currentSchedule?.exerciseIds.map((exId, idx) => {
                  const ex = gymState.masterExercises[exId];
                  if (!ex) return null;
                  return (
                    <div
                      key={exId}
                      className="px-3 py-2 flex items-center justify-between text-xs"
                    >
                      <div className="truncate pr-2">
                        <span className="font-mono text-[#64748b] mr-2">#{idx + 1}</span>
                        <span className="font-semibold text-white">{ex.name}</span>
                        <span className="text-[10px] text-[#64748b] ml-1.5">
                          ({ex.equipmentName})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveExerciseFromSchedule(exId)}
                        className="text-[#64748b] hover:text-[#f43f5e] p-1 transition"
                        title="Remove from routine"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. ADD CUSTOM EXERCISE */}
          {activeSection === 'custom_exercise' && (
            <form onSubmit={handleSaveCustomExercise} className="space-y-3 select-text">
              <div>
                <label className="text-[11px] font-semibold text-[#64748b] block mb-1">
                  Exercise Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Incline Dumbbell Press"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  className="w-full bg-[#1c202a] border border-[#262a36] rounded-lg px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-semibold text-[#64748b] block mb-1">
                    Equipment Category
                  </label>
                  <select
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    className="w-full bg-[#1c202a] border border-[#262a36] rounded-lg px-2 py-2 text-xs text-white"
                  >
                    {EQUIPMENT_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-[#64748b] block mb-1">
                    Measurement Unit
                  </label>
                  <select
                    value={customUnit}
                    onChange={(e) => setCustomUnit(e.target.value as 'kg' | 'reps' | 'sec' | 'min')}
                    className="w-full bg-[#1c202a] border border-[#262a36] rounded-lg px-2 py-2 text-xs text-white"
                  >
                    <option value="kg">Kilograms (kg)</option>
                    <option value="reps">Reps (reps)</option>
                    <option value="sec">Seconds (sec)</option>
                    <option value="min">Minutes (min)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-[#64748b] block mb-1">
                  Target Muscle
                </label>
                <select
                  value={customMuscle}
                  onChange={(e) => setCustomMuscle(e.target.value as PrimaryMuscle)}
                  className="w-full bg-[#1c202a] border border-[#262a36] rounded-lg px-2 py-2 text-xs text-white"
                >
                  {MUSCLE_GROUPS_LIST.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-[#64748b] block mb-1">
                  Default Values ({customUnit})
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    step="any"
                    value={customW1}
                    onChange={(e) => setCustomW1(e.target.value)}
                    className="bg-[#1c202a] border border-[#262a36] rounded-lg px-2 py-1.5 text-xs text-white text-center font-mono"
                    placeholder="Val 1"
                  />
                  <input
                    type="number"
                    step="any"
                    value={customW2}
                    onChange={(e) => setCustomW2(e.target.value)}
                    className="bg-[#1c202a] border border-[#262a36] rounded-lg px-2 py-1.5 text-xs text-white text-center font-mono"
                    placeholder="Val 2"
                  />
                  <input
                    type="number"
                    step="any"
                    value={customW3}
                    onChange={(e) => setCustomW3(e.target.value)}
                    className="bg-[#1c202a] border border-[#262a36] rounded-lg px-2 py-1.5 text-xs text-white text-center font-mono"
                    placeholder="Val 3"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[42px] rounded-xl bg-[#10b981] text-[#14171f] font-bold text-xs flex items-center justify-center gap-1.5 transition active:scale-98"
              >
                <Plus className="w-4 h-4" />
                <span>Save to Master Catalog</span>
              </button>
            </form>
          )}

          {/* 4. BACKUP & RESTORE */}
          {activeSection === 'backup' && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={handleExportCSV}
                className="w-full h-11 px-3 rounded-xl bg-[#161922] hover:bg-[#1c202a] border border-[#262a36] flex items-center justify-between text-xs font-semibold text-white transition"
              >
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-[#10b981]" />
                  <span>Export CSV</span>
                </div>
                <span className="text-[10px] text-[#64748b]">Spreadsheet</span>
              </button>

              <button
                type="button"
                onClick={handleExportJSON}
                className="w-full h-11 px-3 rounded-xl bg-[#161922] hover:bg-[#1c202a] border border-[#262a36] flex items-center justify-between text-xs font-semibold text-white transition"
              >
                <div className="flex items-center gap-2">
                  <FileJson className="w-4 h-4 text-[#38bdf8]" />
                  <span>Export JSON</span>
                </div>
                <span className="text-[10px] text-[#64748b]">Full Data</span>
              </button>

              <div>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleImportFile}
                  accept=".json,application/json"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full h-11 px-3 rounded-xl bg-[#161922] hover:bg-[#1c202a] border border-[#262a36] flex items-center justify-between text-xs font-semibold text-white transition"
                >
                  <div className="flex items-center gap-2">
                    <Upload className="w-4 h-4 text-[#a855f7]" />
                    <span>Import JSON</span>
                  </div>
                  <span className="text-[10px] text-[#64748b]">Restore File</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
