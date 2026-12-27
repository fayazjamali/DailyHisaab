import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Check,
  Copy,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  FolderOpen,
  Globe,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Share2,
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
  getTodayISO,
  hexToRgba,
} from '../utils/format';
import { formatPhoneDisplay } from '../utils/whatsapp';
import {
  BundleState,
  UpdateService,
  formatVersionTag,
  getCurrentBundleVersion,
} from '../utils/updater';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface SettingsViewProps {
  onManualUpdateCheck?: () => Promise<void>;
  checkingUpdate?: boolean;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  onManualUpdateCheck,
  checkingUpdate = false,
}) => {
  const {
    language,
    setLanguage,
    t,
    entries,
    dailyRecords,
    labels,
    whatsappContacts,
    lastBackupAt,
    labelManagerSignal,
    whatsappSectionSignal,
    createLabel,
    updateLabel,
    toggleArchiveLabel,
    deleteLabel,
    addWhatsAppContact,
    deleteWhatsAppContact,
    openDayReport,
    exportBackupJson,
    exportTransactionsCsv,
    importBackupJson,
    resetAllData,
    showToast,
  } = useHisaab();

  const labelSectionRef = useRef<HTMLElement>(null);
  const whatsappSectionRef = useRef<HTMLElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // WhatsApp add contact
  const [waName, setWaName] = useState('');
  const [waPhone, setWaPhone] = useState('');

  // Label editor state
  const [showCreateLabel, setShowCreateLabel] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUrduName, setNewUrduName] = useState('');
  const [newKind, setNewKind] = useState<'out' | 'in' | 'both'>('out');
  const [newColor, setNewColor] = useState(LABEL_COLOR_PALETTE[5].hex);

  const [editingLabel, setEditingLabel] = useState<CustomLabel | null>(null);
  const [editName, setEditName] = useState('');
  const [editUrduName, setEditUrduName] = useState('');
  const [editKind, setEditKind] = useState<'out' | 'in' | 'both'>('out');
  const [editColor, setEditColor] = useState('');

  const [pendingDeleteLabel, setPendingDeleteLabel] = useState<CustomLabel | null>(null);

  // Import preview state
  const [importPreview, setImportPreview] = useState<BackupPayload | null>(null);
  const [importError, setImportError] = useState('');

  // Reset confirm state
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState('');

  // OTA Bundle & Rollback state
  const [bundleState, setBundleState] = useState<BundleState>({
    currentVersion: getCurrentBundleVersion(),
    currentBundleId: 'builtin',
    previousVersion: null,
    previousBundleId: null,
    canRollback: false,
    isNative: false,
  });
  const [showRollbackModal, setShowRollbackModal] = useState(false);
  const [rollingBack, setRollingBack] = useState(false);

  // PWA install prompt
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [swReady, setSwReady] = useState(false);

  useEffect(() => {
    let active = true;
    void UpdateService.getBundleState().then((st) => {
      if (active) setBundleState(st);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (labelManagerSignal > 0) {
      labelSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [labelManagerSignal]);

  useEffect(() => {
    if (whatsappSectionSignal > 0) {
      whatsappSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [whatsappSectionSignal]);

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
      if (e.type === 'transfer' || !e.labelId) continue;
      if (!map[e.labelId]) map[e.labelId] = { count: 0, total: 0 };
      map[e.labelId].count += 1;
      map[e.labelId].total += e.amount;
    }
    return map;
  }, [entries]);

  const activeLabels = labels.filter((l) => !l.archived);
  const archivedLabels = labels.filter((l) => l.archived);
  const closedDaysCount = Object.values(dailyRecords).filter((r) => r.isClosed).length;

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    const saved = await addWhatsAppContact(waName, waPhone);
    if (saved) {
      setWaName('');
      setWaPhone('');
    }
  };

  const handleCreateLabel = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    if (labels.some((l) => l.name.toLowerCase() === trimmed.toLowerCase())) {
      showToast('A label with that name already exists', 'danger');
      return;
    }
    await createLabel(trimmed, newColor, newUrduName, newKind);
    setNewName('');
    setNewUrduName('');
    setNewKind('out');
    setShowCreateLabel(false);
  };

  const handleStartEdit = (lbl: CustomLabel) => {
    setEditingLabel(lbl);
    setEditName(lbl.name);
    setEditUrduName(lbl.urduName ?? '');
    setEditKind(lbl.kind ?? 'out');
    setEditColor(lbl.color);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLabel || !editName.trim()) return;
    await updateLabel(editingLabel.id, editName.trim(), editColor, editUrduName, editKind);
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
    if (res.outcome === 'accepted') showToast('DailyHisaab installed!');
    setInstallPrompt(null);
  };

  const isUrdu = language === 'ur_roman';

  return (
    <div className="space-y-4 px-4 pb-28 pt-3 safe-top">
      {/* Header */}
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{t.settingsTitle}</h1>
          <p className="text-xs font-medium text-slate-500">{t.settingsSub}</p>
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-semibold whitespace-nowrap ${
            isOffline
              ? 'bg-slate-900 text-white'
              : swReady
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                : 'bg-slate-100 text-slate-600'
          }`}
        >
          <WifiOff className="h-3 w-3" />
          {isOffline ? t.offlineMode : swReady ? t.offlineReady : t.localOnly}
        </span>
      </header>

      {/* Install PWA Prompt */}
      {installPrompt && (
        <div className="flex items-center justify-between gap-3 rounded-2xl surface-hero p-4 text-white">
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
            className="rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950"
          >
            Install
          </button>
        </div>
      )}

      {/* === 1. App Language Switcher (English / Roman Urdu) === */}
      <section className="space-y-2.5 rounded-[24px] surface-card p-4 ring-1 ring-slate-100">
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-slate-700" />
          <h2 className="text-sm font-bold text-slate-900">{t.languageSection}</h2>
        </div>
        <p className="text-[11.5px] text-slate-500">{t.languageSub}</p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setLanguage('en')}
            className={`h-11 rounded-xl border-2 text-sm font-bold transition-all ${
              language === 'en'
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => setLanguage('ur_roman')}
            className={`h-11 rounded-xl border-2 text-sm font-bold transition-all ${
              language === 'ur_roman'
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            Roman Urdu
          </button>
        </div>
      </section>

      {/* === 2. WhatsApp Numbers Manager === */}
      <section
        ref={whatsappSectionRef}
        className="space-y-3 rounded-[24px] surface-card p-4 ring-1 ring-slate-100"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900">{t.whatsappSection}</h2>
          </div>
          <button
            type="button"
            onClick={() => openDayReport(getTodayISO())}
            className="inline-flex h-8 items-center gap-1 rounded-xl bg-emerald-600 px-3 text-[11px] font-bold text-white hover:bg-emerald-700"
          >
            <MessageCircle className="h-3 w-3" />
            {t.sendTodayReport}
          </button>
        </div>

        <p className="text-[11.5px] text-slate-500">{t.whatsappSub}</p>

        <form onSubmit={handleAddContact} className="space-y-2 rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200/70">
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              placeholder={t.contactNamePlaceholder}
              value={waName}
              onChange={(e) => setWaName(e.target.value)}
              maxLength={32}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
            />
            <input
              type="tel"
              placeholder={t.phonePlaceholder}
              value={waPhone}
              onChange={(e) => setWaPhone(e.target.value)}
              maxLength={20}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={!waPhone.trim()}
            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 text-xs font-bold text-white disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
            {t.addNumber}
          </button>
        </form>

        {whatsappContacts.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 px-3 py-3 text-center text-[11.5px] text-slate-400">
            {t.noContactsYet}
          </p>
        ) : (
          <div className="space-y-2">
            {whatsappContacts.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50/70 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-900">{c.name}</p>
                  <p className="text-[11px] font-medium text-slate-400 tabular-nums">
                    {formatPhoneDisplay(c.phone)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteWhatsAppContact(c.id)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white hover:text-red-600"
                  aria-label={`Delete ${c.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* === 3. Custom Labels Manager (with English + Urdu names) === */}
      <section
        ref={labelSectionRef}
        className="space-y-3 rounded-[24px] surface-card p-4 ring-1 ring-slate-100"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-slate-700" />
            <h2 className="text-sm font-bold text-slate-900">{t.customLabelsSection}</h2>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateLabel((v) => !v)}
            className="inline-flex h-8 items-center gap-1 rounded-xl bg-slate-900 px-3 text-xs font-bold text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            {t.newLabelBtn}
          </button>
        </div>

        <p className="text-[11.5px] text-slate-500">
          {isUrdu
            ? 'Paisa Aaya aur Paisa Gaya dono ke liye labels. English aur Roman Urdu / Urdu naam rakhein.'
            : 'Used on both Money In and Money Out. Add English and Roman Urdu / Urdu names.'}
        </p>

        {showCreateLabel && (
          <form
            onSubmit={handleCreateLabel}
            className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 animate-pop-in"
          >
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-white p-1 ring-1 ring-slate-200">
              {(
                [
                  { id: 'in' as const, label: t.moneyIn },
                  { id: 'out' as const, label: t.moneyOut },
                  { id: 'both' as const, label: isUrdu ? 'Dono' : 'Both' },
                ]
              ).map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setNewKind(k.id)}
                  className={`h-7 rounded-lg text-[11px] font-bold transition-colors ${
                    newKind === k.id
                      ? k.id === 'in'
                        ? 'bg-emerald-600 text-white'
                        : k.id === 'out'
                          ? 'bg-red-600 text-white'
                          : 'bg-slate-900 text-white'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {k.label}
                </button>
              ))}
            </div>
            <input
              type="text"
              placeholder={t.englishNameLabel}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              maxLength={28}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
            />
            <input
              type="text"
              placeholder={t.urduNameLabel}
              value={newUrduName}
              onChange={(e) => setNewUrduName(e.target.value)}
              maxLength={36}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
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
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={!newName.trim()}
                className="h-9 flex-1 rounded-xl bg-slate-900 text-xs font-bold text-white disabled:opacity-40"
              >
                {t.save}
              </button>
            </div>
          </form>
        )}

        <div className="space-y-2">
          {activeLabels.map((lbl) => {
            const usage = usageByLabel[lbl.id];
            const isEditing = editingLabel?.id === lbl.id;
            const kind = lbl.kind ?? 'out';

            if (isEditing) {
              return (
                <form
                  key={lbl.id}
                  onSubmit={handleSaveEdit}
                  className="space-y-2 rounded-2xl border border-slate-300 bg-slate-50 p-3"
                >
                  <div className="grid grid-cols-3 gap-1 rounded-xl bg-white p-1 ring-1 ring-slate-200">
                    {(
                      [
                        { id: 'in' as const, label: t.moneyIn },
                        { id: 'out' as const, label: t.moneyOut },
                        { id: 'both' as const, label: isUrdu ? 'Dono' : 'Both' },
                      ]
                    ).map((k) => (
                      <button
                        key={k.id}
                        type="button"
                        onClick={() => setEditKind(k.id)}
                        className={`h-7 rounded-lg text-[11px] font-bold transition-colors ${
                          editKind === k.id
                            ? k.id === 'in'
                              ? 'bg-emerald-600 text-white'
                              : k.id === 'out'
                                ? 'bg-red-600 text-white'
                                : 'bg-slate-900 text-white'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        {k.label}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    placeholder={t.englishNameLabel}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    maxLength={28}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold focus:border-slate-900 focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder={t.urduNameLabel}
                    value={editUrduName}
                    onChange={(e) => setEditUrduName(e.target.value)}
                    maxLength={36}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium focus:border-slate-900 focus:outline-none"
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
                      {t.cancel}
                    </button>
                    <button
                      type="submit"
                      className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-xl bg-slate-900 text-xs font-bold text-white"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {t.save}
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
                  <span className="h-3.5 w-3.5 shrink-0 rounded-full" style={{ backgroundColor: lbl.color }} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-sm font-semibold text-slate-900">{lbl.name}</p>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[9.5px] font-bold uppercase ${
                          kind === 'in'
                            ? 'bg-emerald-100 text-emerald-700'
                            : kind === 'out'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {kind === 'in' ? 'IN' : kind === 'out' ? 'OUT' : 'BOTH'}
                      </span>
                    </div>
                    {lbl.urduName && (
                      <p className="text-[11.5px] font-medium text-slate-600">{lbl.urduName}</p>
                    )}
                    <p className="text-[10.5px] font-medium text-slate-400 tabular-nums">
                      {usage
                        ? `${usage.count} ${usage.count === 1 ? 'entry' : 'entries'} · ${formatPKR(usage.total)}`
                        : '0 entries'}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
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

      {/* === 4. Backup & Restore (with clear storage location guide!) === */}
      <section className="space-y-3 rounded-[24px] surface-card p-4 ring-1 ring-slate-100">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-slate-700" />
          <h2 className="text-sm font-bold text-slate-900">{t.backupSection}</h2>
        </div>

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

        {/* Clear Explanation of Where Data Goes */}
        <div className="flex items-start gap-2.5 rounded-2xl bg-blue-50/80 p-3 text-xs leading-relaxed text-blue-900 ring-1 ring-blue-100">
          <FolderOpen className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
          <div className="space-y-1">
            <p className="font-bold">{t.howToRestoreTitle}</p>
            <p className="text-[11.5px] text-blue-800">{t.backupWhereHint}</p>
            <p className="text-[11px] font-semibold text-blue-900">
              {lastBackupAt
                ? `${t.lastBackupLabel}: ${formatAuditTimestamp(lastBackupAt)}`
                : t.neverBackedUp}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={() => exportBackupJson('download')}
            className="flex h-11 w-full items-center justify-between rounded-2xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <span className="inline-flex items-center gap-2.5">
              <FileJson className="h-4 w-4 text-emerald-400" />
              {t.exportJsonBtn}
            </span>
            <Download className="h-4 w-4 text-slate-300" />
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => exportBackupJson('share')}
              className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
            >
              <Share2 className="h-3.5 w-3.5" />
              {isUrdu ? 'Drive / WhatsApp' : 'Share to Drive'}
            </button>
            <button
              type="button"
              onClick={() => exportBackupJson('copy')}
              className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Copy className="h-3.5 w-3.5" />
              {t.copyBackupBtn}
            </button>
          </div>

          <button
            type="button"
            onClick={() => exportTransactionsCsv(entries, 'all')}
            disabled={entries.length === 0}
            className="flex h-11 w-full items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40"
          >
            <span className="inline-flex items-center gap-2.5">
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              {t.exportCsvBtn}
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
            className="flex h-11 w-full items-center justify-between rounded-2xl border border-blue-200 bg-blue-50/70 px-4 text-sm font-bold text-blue-900 hover:bg-blue-100"
          >
            <span className="inline-flex items-center gap-2.5">
              <Upload className="h-4 w-4 text-blue-600" />
              {t.importJsonBtn}
            </span>
            <span className="text-xs font-semibold text-blue-700">{t.restoreText}</span>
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
            {t.resetAllBtn}
          </button>
        </div>
      </section>

      {/* === 5. App Updates & Rollback (OTA Live Updates) === */}
      <section className="space-y-3 rounded-[24px] surface-card p-4 ring-1 ring-slate-100">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <RefreshCw className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900">
              {isUrdu ? 'App Updates aur Rollback' : 'App Updates & Rollback'}
            </h2>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10.5px] font-bold text-slate-600">
            {bundleState.currentBundleId === 'builtin'
              ? isUrdu
                ? 'Built-in APK'
                : 'Built-in'
              : 'OTA Live'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-50 p-3">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-400">
              {isUrdu ? 'Active Version' : 'Current Version'}
            </p>
            <p className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums">
              {formatVersionTag(bundleState.currentVersion)}
            </p>
          </div>
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-400">
              {isUrdu ? 'Pichla Version' : 'Previous Version'}
            </p>
            <p className="mt-0.5 text-sm font-bold text-slate-700 tabular-nums">
              {bundleState.previousVersion
                ? `${formatVersionTag(bundleState.previousVersion)}${bundleState.previousBundleId === 'builtin' ? ' (APK)' : ''}`
                : isUrdu
                  ? 'Koi nahi'
                  : 'None'}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          {onManualUpdateCheck && (
            <button
              type="button"
              onClick={onManualUpdateCheck}
              disabled={checkingUpdate}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${checkingUpdate ? 'animate-spin' : ''}`} />
              {checkingUpdate
                ? isUrdu
                  ? 'Check ho raha hai...'
                  : 'Checking...'
                : isUrdu
                  ? 'Updates Check Karein'
                  : 'Check for Updates'}
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowRollbackModal(true)}
            disabled={!bundleState.canRollback || rollingBack}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 text-xs font-bold text-amber-900 transition-colors hover:bg-amber-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-400"
          >
            <RotateCcw className="h-4 w-4" />
            {isUrdu ? 'Pichlay Version Par Wapas Jayein' : 'Rollback to Previous Version'}
          </button>
        </div>

        <p className="text-[11px] leading-relaxed text-slate-500">
          {bundleState.canRollback
            ? isUrdu
              ? 'Agar naya update sahi kaam na kare to pichlay version par wapas jayein. Aap ka data mehfooz rahega.'
              : 'Reverts to the previous bundle and deletes the faulty update. All local ledger entries stay untouched.'
            : isUrdu
              ? 'Jab aap koi naya OTA update lagayenge to rollback button active ho jayega.'
              : 'Rollback becomes active once an over-the-air update has been applied inside the Android APK.'}
        </p>
      </section>

      {/* === 6. About === */}
      <section className="rounded-[24px] surface-card p-5 text-center ring-1 ring-slate-100">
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
          {formatVersionTag(bundleState.currentVersion)} · {t.aboutSub}
        </p>
        <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
          <ShieldCheck className="h-3.5 w-3.5" />
          {t.offlineBadgeText}
        </div>
        <p className="mt-4 border-t border-slate-100 pt-3 text-xs font-medium text-slate-400">
          DailyHisaab — {t.poweredBy} <span className="font-semibold text-slate-600">Fayaz Jamali</span>
        </p>
      </section>

      {/* Rollback Confirmation Modal */}
      {showRollbackModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
          onClick={() => !rollingBack && setShowRollbackModal(false)}
        >
          <div
            className="w-full max-w-[360px] rounded-3xl bg-white p-5 shadow-2xl animate-pop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                <RotateCcw className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {isUrdu ? 'Rollback Karein?' : 'Rollback Update?'}
                </h3>
                <p className="text-[11px] font-medium text-slate-500">
                  {formatVersionTag(bundleState.currentVersion)} →{' '}
                  {formatVersionTag(bundleState.previousVersion || '1.0.0')}
                </p>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              {isUrdu
                ? 'App pichlay version par chali jayegi aur naya faulty update delete ho jayega. Aap ke saare Dakhal/Account entries bilkul mehfooz rahenge.'
                : 'This switches back to the previous saved bundle, deletes the current downloaded update, and reloads. All local ledger entries stay untouched.'}
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setShowRollbackModal(false)}
                disabled={rollingBack}
                className="h-10 flex-1 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 disabled:opacity-50"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                disabled={rollingBack}
                onClick={async () => {
                  setRollingBack(true);
                  try {
                    const res = await UpdateService.rollbackToPrevious();
                    showToast(
                      isUrdu
                        ? `Version ${formatVersionTag(res.restoredVersion)} par wapas aa gaye — data mehfooz hai`
                        : `Rolled back to ${formatVersionTag(res.restoredVersion)} — ledger entries untouched`
                    );
                  } catch {
                    setRollingBack(false);
                    setShowRollbackModal(false);
                    showToast(
                      isUrdu ? 'Rollback nahi ho saka' : 'Could not roll back update',
                      'danger'
                    );
                  }
                }}
                className="h-10 flex-1 rounded-xl bg-amber-600 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-60"
              >
                {rollingBack
                  ? isUrdu
                    ? 'Wapas ja rahe...'
                    : 'Rolling back...'
                  : isUrdu
                    ? 'Haan, Rollback'
                    : 'Confirm Rollback'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Label Confirmation */}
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
              Past transactions will stay safe with "{pendingDeleteLabel.name}" preserved on old records.
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setPendingDeleteLabel(null)}
                className="h-10 flex-1 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteLabel(pendingDeleteLabel.id);
                  setPendingDeleteLabel(null);
                }}
                className="h-10 flex-1 rounded-xl bg-red-600 text-xs font-bold text-white"
              >
                {t.delete}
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
              Exported on <strong>{formatAuditTimestamp(importPreview.exportedAt)}</strong>. Current data on this phone will be replaced.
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
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                className="h-10 flex-1 rounded-xl bg-slate-900 text-xs font-bold text-white"
              >
                Restore Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Double-Confirm Modal */}
      {showResetModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
          onClick={() => setShowResetModal(false)}
        >
          <div
            className="w-full max-w-[380px] rounded-3xl bg-white p-5 shadow-2xl animate-pop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-red-700">Reset All Data?</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Export a JSON backup first! All local entries, closings, labels, and WhatsApp numbers will be erased.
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
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                disabled={resetConfirmText.trim().toUpperCase() !== 'RESET'}
                className="h-10 flex-1 rounded-xl bg-red-600 text-xs font-bold text-white disabled:opacity-40"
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
