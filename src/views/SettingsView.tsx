import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Check,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  Pencil,
  Plus,
  ShieldCheck,
  Smartphone,
  Tag,
  Trash2,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import { BackupPayload, CustomLabel } from '../types';
import { useHisaab } from '../context/HisaabContext';
import {
  LABEL_COLOR_PALETTE,
  formatAuditTimestamp,
  formatPKR,
  hexToRgba,
} from '../utils/format';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const SettingsView: React.FC = () => {
  const {
    entries,
    dailyRecords,
    labels,
    lastBackupAt,
    labelManagerSignal,
    createLabel,
    updateLabel,
    toggleArchiveLabel,
    deleteLabel,
    exportBackupJson,
    exportTransactionsCsv,
    importBackupJson,
    resetAllData,
    showToast,
  } = useHisaab();

  const labelSectionRef = useRef<HTMLElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Label editor state
  const [showCreateLabel, setShowCreateLabel] = useState(false);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(LABEL_COLOR_PALETTE[5].hex);

  const [editingLabel, setEditingLabel] = useState<CustomLabel | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState('');

  const [pendingDeleteLabel, setPendingDeleteLabel] = useState<CustomLabel | null>(null);

  // Import preview state
  const [importPreview, setImportPreview] = useState<BackupPayload | null>(null);
  const [importError, setImportError] = useState('');

  // Reset confirm state
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState('');

  // PWA install prompt
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [swReady, setSwReady] = useState(false);

  useEffect(() => {
    if (labelManagerSignal > 0) {
      labelSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [labelManagerSignal]);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);

    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready
        .then(() => setSwReady(true))
        .catch(() => setSwReady(false));
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const usageByLabel = useMemo(() => {
    const map: Record<string, { count: number; total: number }> = {};
    for (const e of entries) {
      if (e.type !== 'out' || !e.labelId) continue;
      if (!map[e.labelId]) map[e.labelId] = { count: 0, total: 0 };
      map[e.labelId].count += 1;
      map[e.labelId].total += e.amount;
    }
    return map;
  }, [entries]);

  const activeLabels = labels.filter((l) => !l.archived);
  const archivedLabels = labels.filter((l) => l.archived);
  const closedDaysCount = Object.values(dailyRecords).filter((r) => r.isClosed).length;

  const handleCreateLabel = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    if (labels.some((l) => l.name.toLowerCase() === trimmed.toLowerCase())) {
      showToast('A label with that name already exists', 'danger');
      return;
    }
    await createLabel(trimmed, newColor);
    setNewName('');
    setShowCreateLabel(false);
  };

  const handleStartEdit = (lbl: CustomLabel) => {
    setEditingLabel(lbl);
    setEditName(lbl.name);
    setEditColor(lbl.color);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLabel || !editName.trim()) return;
    await updateLabel(editingLabel.id, editName.trim(), editColor);
    setEditingLabel(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError('');
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as BackupPayload;
        if (
          !parsed ||
          !parsed.data ||
          !Array.isArray(parsed.data.entries) ||
          !Array.isArray(parsed.data.labels)
        ) {
          setImportError('Invalid DailyHisaab backup file format.');
          return;
        }
        setImportPreview(parsed);
      } catch {
        setImportError('Could not read JSON file. Please pick a valid backup.');
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmImport = async () => {
    if (!importPreview) return;
    await importBackupJson(importPreview);
    setImportPreview(null);
  };

  const handleConfirmReset = async () => {
    if (resetConfirmText.trim().toUpperCase() !== 'RESET') return;
    await resetAllData();
    setShowResetModal(false);
    setResetConfirmText('');
  };

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const res = await installPrompt.userChoice;
    if (res.outcome === 'accepted') {
      showToast('DailyHisaab installed!');
    }
    setInstallPrompt(null);
  };

  return (
    <div className="space-y-4 px-4 pb-36 pt-3 safe-top">
      {/* Header */}
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Settings</h1>
          <p className="text-xs font-medium text-slate-500">Labels, backup &amp; app info</p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
            isOffline
              ? 'bg-slate-900 text-white'
              : swReady
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                : 'bg-slate-100 text-slate-600'
          }`}
        >
          <WifiOff className="h-3 w-3" />
          {isOffline ? 'Offline Mode' : swReady ? 'Offline Ready' : 'Local Only'}
        </span>
      </header>

      {/* Install PWA prompt banner when supported */}
      {installPrompt && (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-900 p-4 text-white shadow-card">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">
              <Smartphone className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-sm font-bold">Install DailyHisaab</p>
              <p className="text-[11px] text-slate-300">Add to your Android home screen</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleInstallClick}
            className="rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
          >
            Install
          </button>
        </div>
      )}

      {/* === 1. Custom Labels Manager === */}
      <section
        ref={labelSectionRef}
        className="space-y-3 rounded-[24px] bg-white p-4 shadow-card ring-1 ring-slate-100"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-slate-700" />
            <h2 className="text-sm font-bold text-slate-900">Custom Labels</h2>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateLabel((v) => !v)}
            className="inline-flex h-8 items-center gap-1 rounded-xl bg-slate-900 px-3 text-xs font-bold text-white hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            New Label
          </button>
        </div>

        <p className="text-[11.5px] text-slate-500">
          Used on Money Out entries. Deleting a label keeps its historical name safely attached to past transactions.
        </p>

        {/* Create new label form */}
        {showCreateLabel && (
          <form
            onSubmit={handleCreateLabel}
            className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-3 animate-pop-in"
          >
            <input
              type="text"
              placeholder="Label name (e.g. Fuel, Shop Rent)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              maxLength={28}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
            />
            <div className="flex flex-wrap gap-2">
              {LABEL_COLOR_PALETTE.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setNewColor(c.hex)}
                  className={`h-7 w-7 rounded-full transition-transform ${
                    newColor === c.hex ? 'scale-110 ring-2 ring-slate-900 ring-offset-2' : ''
                  }`}
                  style={{ backgroundColor: c.hex }}
                  aria-label={c.name}
                />
              ))}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowCreateLabel(false)}
                className="h-9 flex-1 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!newName.trim()}
                className="h-9 flex-1 rounded-xl bg-slate-900 text-xs font-bold text-white disabled:opacity-40"
              >
                Save Label
              </button>
            </div>
          </form>
        )}

        {/* Active Labels List */}
        <div className="space-y-2">
          {activeLabels.map((lbl) => {
            const usage = usageByLabel[lbl.id];
            const isEditing = editingLabel?.id === lbl.id;

            if (isEditing) {
              return (
                <form
                  key={lbl.id}
                  onSubmit={handleSaveEdit}
                  className="space-y-2.5 rounded-2xl border border-slate-300 bg-slate-50 p-3"
                >
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    maxLength={28}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-2">
                    {LABEL_COLOR_PALETTE.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => setEditColor(c.hex)}
                        className={`h-6 w-6 rounded-full ${
                          editColor === c.hex ? 'scale-110 ring-2 ring-slate-900 ring-offset-2' : ''
                        }`}
                        style={{ backgroundColor: c.hex }}
                        aria-label={c.name}
                      />
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingLabel(null)}
                      className="h-8 flex-1 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-xl bg-slate-900 text-xs font-bold text-white"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Update
                    </button>
                  </div>
                </form>
              );
            }

            return (
              <div
                key={lbl.id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50/70 px-3 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full"
                    style={{ backgroundColor: lbl.color }}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{lbl.name}</p>
                    <p className="text-[11px] font-medium text-slate-400 tabular-nums">
                      {usage
                        ? `${usage.count} ${usage.count === 1 ? 'entry' : 'entries'} · ${formatPKR(usage.total)}`
                        : 'No entries yet'}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleStartEdit(lbl)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-slate-900"
                    aria-label={`Edit ${lbl.name}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleArchiveLabel(lbl.id)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-amber-600"
                    aria-label={`Archive ${lbl.name}`}
                    title="Archive label"
                  >
                    <Archive className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDeleteLabel(lbl)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-red-600"
                    aria-label={`Delete ${lbl.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Archived Labels */}
        {archivedLabels.length > 0 && (
          <div className="space-y-1.5 border-t border-slate-100 pt-3">
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
              Archived ({archivedLabels.length})
            </p>
            {archivedLabels.map((lbl) => (
              <div
                key={lbl.id}
                className="flex items-center justify-between rounded-xl px-3 py-2 text-xs"
                style={{ backgroundColor: hexToRgba(lbl.color, 0.06) }}
              >
                <span className="flex items-center gap-2 font-semibold text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full opacity-60" style={{ backgroundColor: lbl.color }} />
                  {lbl.name}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => toggleArchiveLabel(lbl.id)}
                    className="inline-flex h-7 items-center gap-1 rounded-lg bg-white px-2 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200"
                  >
                    <ArchiveRestore className="h-3 w-3" />
                    Restore
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDeleteLabel(lbl)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:text-red-600"
                    aria-label={`Delete ${lbl.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* === 2. Offline Backup & Restore === */}
      <section className="space-y-3 rounded-[24px] bg-white p-4 shadow-card ring-1 ring-slate-100">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-slate-700" />
          <h2 className="text-sm font-bold text-slate-900">Backup &amp; Restore</h2>
        </div>

        {/* Local Storage Stats */}
        <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 p-3 text-center">
          <div>
            <p className="text-lg font-bold text-slate-900 tabular-nums">{entries.length}</p>
            <p className="text-[10.5px] font-semibold text-slate-400">
              {entries.length === 1 ? 'Entry' : 'Entries'}
            </p>
          </div>
          <div>
            <p className="text-lg font-bold text-slate-900 tabular-nums">{closedDaysCount}</p>
            <p className="text-[10.5px] font-semibold text-slate-400">
              {closedDaysCount === 1 ? 'Closed Day' : 'Closed Days'}
            </p>
          </div>
          <div>
            <p className="text-lg font-bold text-slate-900 tabular-nums">{labels.length}</p>
            <p className="text-[10.5px] font-semibold text-slate-400">
              {labels.length === 1 ? 'Label' : 'Labels'}
            </p>
          </div>
        </div>

        {lastBackupAt && (
          <p className="text-[11px] font-medium text-emerald-700">
            Last JSON backup: {formatAuditTimestamp(lastBackupAt)}
          </p>
        )}

        <div className="space-y-2">
          <button
            type="button"
            onClick={exportBackupJson}
            className="flex h-11 w-full items-center justify-between rounded-2xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <span className="inline-flex items-center gap-2.5">
              <FileJson className="h-4 w-4 text-emerald-400" />
              Export Full Backup (.json)
            </span>
            <Download className="h-4 w-4 text-slate-300" />
          </button>

          <button
            type="button"
            onClick={() => exportTransactionsCsv(entries, 'all')}
            disabled={entries.length === 0}
            className="flex h-11 w-full items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40"
          >
            <span className="inline-flex items-center gap-2.5">
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              Export All Transactions (.csv)
            </span>
            <Download className="h-4 w-4 text-slate-400" />
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex h-11 w-full items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <span className="inline-flex items-center gap-2.5">
              <Upload className="h-4 w-4 text-blue-600" />
              Import Backup (.json)
            </span>
            <span className="text-xs font-medium text-slate-400">Restore</span>
          </button>
        </div>

        {importError && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
            {importError}
          </p>
        )}

        <div className="border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => {
              setResetConfirmText('');
              setShowResetModal(true);
            }}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-2xl border border-red-200 bg-red-50 text-xs font-bold text-red-700 hover:bg-red-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Reset All Local Data
          </button>
        </div>
      </section>

      {/* === 3. About DailyHisaab === */}
      <section className="rounded-[24px] bg-white p-5 text-center shadow-card ring-1 ring-slate-100">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900 shadow-sm">
          <svg viewBox="0 0 64 64" className="h-9 w-9" aria-hidden="true">
            <rect x="8" y="12" width="48" height="18" rx="5" fill="#10B981" />
            <rect x="8" y="34" width="48" height="18" rx="5" fill="#3B82F6" />
            <rect x="22" y="19" width="20" height="4" rx="2" fill="#FFFFFF" />
            <circle cx="18" cy="43" r="2.8" fill="#FFFFFF" />
            <rect x="24" y="41" width="22" height="4" rx="2" fill="#FFFFFF" />
          </svg>
        </div>
        <h3 className="mt-3 text-base font-bold text-slate-900">DailyHisaab</h3>
        <p className="mt-0.5 text-xs font-medium text-slate-500">
          Version 1.0.0 · Dakhal &amp; Account Tracker
        </p>
        <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
          <ShieldCheck className="h-3.5 w-3.5" />
          100% offline · stored only on this device
        </div>
        <p className="mt-4 border-t border-slate-100 pt-3 text-xs font-medium text-slate-400">
          DailyHisaab — Powered By <span className="font-semibold text-slate-600">Fayaz Jamali</span>
        </p>
      </section>

      {/* Delete Label Confirmation Dialog */}
      {pendingDeleteLabel && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
          onClick={() => setPendingDeleteLabel(null)}
        >
          <div
            className="w-full max-w-[360px] rounded-3xl bg-white p-5 shadow-2xl animate-pop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-slate-900">Delete "{pendingDeleteLabel.name}"?</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
              Past transactions will <strong className="text-slate-700">not</strong> be deleted. Their historical label name "{pendingDeleteLabel.name}" stays preserved on older records.
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setPendingDeleteLabel(null)}
                className="h-10 flex-1 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteLabel(pendingDeleteLabel.id);
                  setPendingDeleteLabel(null);
                }}
                className="h-10 flex-1 rounded-xl bg-red-600 text-xs font-bold text-white hover:bg-red-700"
              >
                Delete Label
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import Preview Modal */}
      {importPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
          onClick={() => setImportPreview(null)}
        >
          <div
            className="w-full max-w-[380px] rounded-3xl bg-white p-5 shadow-2xl animate-pop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <h3 className="text-base font-bold text-slate-900">Restore Backup?</h3>
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              This will replace current device data with the backup file exported on{' '}
              <strong>{formatAuditTimestamp(importPreview.exportedAt)}</strong>.
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 p-3 text-center">
              <div>
                <p className="text-base font-bold text-slate-900 tabular-nums">
                  {importPreview.data.entries.length}
                </p>
                <p className="text-[10px] font-semibold text-slate-400">Entries</p>
              </div>
              <div>
                <p className="text-base font-bold text-slate-900 tabular-nums">
                  {importPreview.data.dailyRecords?.length ?? 0}
                </p>
                <p className="text-[10px] font-semibold text-slate-400">Days</p>
              </div>
              <div>
                <p className="text-base font-bold text-slate-900 tabular-nums">
                  {importPreview.data.labels.length}
                </p>
                <p className="text-[10px] font-semibold text-slate-400">Labels</p>
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="h-10 flex-1 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                className="h-10 flex-1 rounded-xl bg-slate-900 text-xs font-bold text-white hover:bg-slate-800"
              >
                Restore Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset All Data Double-Confirmation Modal */}
      {showResetModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
          onClick={() => setShowResetModal(false)}
        >
          <div
            className="w-full max-w-[380px] rounded-3xl bg-white p-5 shadow-2xl animate-pop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-red-700">Reset All Local Data?</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              All entries, daily closings, and custom labels will be permanently erased from this device. Export a JSON backup first if you might need them.
            </p>
            <div className="mt-3">
              <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                Type <strong>RESET</strong> to confirm
              </label>
              <input
                type="text"
                value={resetConfirmText}
                onChange={(e) => setResetConfirmText(e.target.value)}
                placeholder="RESET"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold uppercase tracking-wider text-slate-900 focus:border-red-500 focus:outline-none"
              />
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setShowResetModal(false)}
                className="h-10 flex-1 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                disabled={resetConfirmText.trim().toUpperCase() !== 'RESET'}
                className="h-10 flex-1 rounded-xl bg-red-600 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-40"
              >
                Erase Everything
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
