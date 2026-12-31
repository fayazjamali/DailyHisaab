import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  History,
  Plus,
  Smartphone,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { EntryType, WalletType } from '../types';
import { useHisaab } from '../context/HisaabContext';
import {
  LABEL_COLOR_PALETTE,
  formatAuditTimestamp,
  formatDisplayDate,
  formatPKR,
  formatTime12h,
  getCurrentTimeHHMM,
  getTodayISO,
  hexToRgba,
  parseAmountInput,
} from '../utils/format';
import { getLocalizedLabelName } from '../utils/i18n';

interface HistorySuggestion {
  text: string;
  count: number;
  lastTimestamp: number;
  lastAmount: number;
  lastWallet: WalletType;
  lastLabelId: string | null;
  lastType: EntryType;
}

/**
 * Keyboard-friendly Entry Sheet:
 * - Anchors directly to window.visualViewport so inputs, suggestions, and Save button
 *   always remain clearly visible ABOVE the soft keyboard (never hidden behind it).
 * - Places Amount & Details + Smart Suggestions at the top so no scrolling is needed while typing.
 * - Enables full predictive keyboard suggestions (autoComplete/autoCorrect/spellCheck) on Details.
 */
export const EntryModal: React.FC = () => {
  const {
    entryModalOpen,
    editingEntry,
    entryDefaultType,
    entryDateOverride,
    closeEntryModal,
    entries,
    activeLabels,
    labelsMap,
    dailyRecords,
    saveEntry,
    deleteEntry,
    createLabel,
    language,
    t,
  } = useHisaab();

  const [type, setType] = useState<EntryType>('in');
  const [amountStr, setAmountStr] = useState('');
  const [wallet, setWallet] = useState<WalletType>('dakhal');
  const [toWallet, setToWallet] = useState<WalletType>('account');
  const [selectedLabelIds, setSelectedLabelIds] = useState<string[]>([]);
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [time, setTime] = useState(getCurrentTimeHHMM());
  const [editNote, setEditNote] = useState('');
  const [suggestedAmountHint, setSuggestedAmountHint] = useState<number | null>(null);

  const [showDateTimePickers, setShowDateTimePickers] = useState(false);

  // Inline new label creation
  const [showNewLabel, setShowNewLabel] = useState(false);
  const [newLabelName, setNewLabelName] = useState('');
  const [newLabelUrdu, setNewLabelUrdu] = useState('');
  const [newLabelColor, setNewLabelColor] = useState(LABEL_COLOR_PALETTE[4].hex);
  const [newLabelKind, setNewLabelKind] = useState<'in' | 'out' | 'both'>('out');

  // Audit & delete
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showAuditLog, setShowAuditLog] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Exact visualViewport box so sheet + Save button always sit cleanly above the keyboard
  const [vvBox, setVvBox] = useState<{ top: number; height: number } | null>(null);

  const amountRef = useRef<HTMLInputElement>(null);
  const descRef = useRef<HTMLInputElement>(null);
  const scrollBodyRef = useRef<HTMLDivElement>(null);

  const isUrdu = language === 'ur_roman';

  useEffect(() => {
    if (!entryModalOpen) {
      setVvBox(null);
      return;
    }
    const vv = window.visualViewport;
    if (!vv) return;

    const update = () => {
      setVvBox({
        top: Math.max(0, Math.round(vv.offsetTop)),
        height: Math.max(260, Math.round(vv.height)),
      });
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, [entryModalOpen]);

  const keepFieldAboveKeyboard = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    setTimeout(() => {
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 160);
  }, []);

  useEffect(() => {
    if (!entryModalOpen) return;
    setError('');
    setConfirmDelete(false);
    setShowNewLabel(false);
    setShowAuditLog(false);
    setShowDateTimePickers(false);
    setEditNote('');
    setNewLabelName('');
    setNewLabelUrdu('');
    setSuggestedAmountHint(null);

    if (editingEntry) {
      setType(editingEntry.type);
      setAmountStr(String(editingEntry.amount));
      setWallet(editingEntry.wallet);
      setToWallet(editingEntry.toWallet ?? (editingEntry.wallet === 'dakhal' ? 'account' : 'dakhal'));
      const initialIds =
        Array.isArray(editingEntry.labelIds) && editingEntry.labelIds.length > 0
          ? editingEntry.labelIds
          : editingEntry.labelId
            ? [editingEntry.labelId]
            : [];
      setSelectedLabelIds(initialIds);
      setDescription(editingEntry.description);
      setDate(editingEntry.date);
      setTime(editingEntry.time);
      setNewLabelKind(editingEntry.type === 'in' ? 'in' : 'out');
    } else {
      setType(entryDefaultType);
      setAmountStr('');
      setWallet('dakhal');
      setToWallet('account');
      setSelectedLabelIds([]);
      setDescription('');
      setDate(entryDateOverride || getTodayISO());
      setTime(getCurrentTimeHHMM());
      setNewLabelColor(entryDefaultType === 'in' ? '#059669' : '#DC2626');
      setNewLabelKind(entryDefaultType === 'in' ? 'in' : 'out');
    }

    const timer = setTimeout(() => {
      if (!editingEntry) {
        amountRef.current?.focus();
      }
      if (scrollBodyRef.current) {
        scrollBodyRef.current.scrollTop = 0;
      }
    }, 160);
    return () => clearTimeout(timer);
  }, [entryModalOpen, editingEntry, entryDefaultType, entryDateOverride]);

  const visibleLabels = useMemo(() => {
    if (type === 'transfer') return [];
    return activeLabels.filter((lbl) => {
      const k = lbl.kind ?? 'out';
      return k === 'both' || k === type;
    });
  }, [activeLabels, type]);

  const suggestions = useMemo<HistorySuggestion[]>(() => {
    if (editingEntry) return [];
    const map = new Map<string, HistorySuggestion>();
    const query = description.trim().toLowerCase();

    for (const e of entries) {
      const desc = e.description.trim();
      if (!desc) continue;
      if (e.type !== type) continue;
      const key = desc.toLowerCase();
      if (query && !key.includes(query)) continue;
      if (query && key === query) continue;

      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
        if (e.timestamp > existing.lastTimestamp) {
          existing.lastTimestamp = e.timestamp;
          existing.lastAmount = e.amount;
          existing.lastWallet = e.wallet;
          existing.lastLabelId = e.labelId ?? null;
        }
      } else {
        map.set(key, {
          text: desc,
          count: 1,
          lastTimestamp: e.timestamp,
          lastAmount: e.amount,
          lastWallet: e.wallet,
          lastLabelId: e.labelId ?? null,
          lastType: e.type,
        });
      }
    }

    return Array.from(map.values())
      .sort((a, b) => {
        if (query) {
          const aStarts = a.text.toLowerCase().startsWith(query) ? 1 : 0;
          const bStarts = b.text.toLowerCase().startsWith(query) ? 1 : 0;
          if (aStarts !== bStarts) return bStarts - aStarts;
        }
        if (b.count !== a.count) return b.count - a.count;
        return b.lastTimestamp - a.lastTimestamp;
      })
      .slice(0, 6);
  }, [description, editingEntry, entries, type]);

  if (!entryModalOpen) return null;

  const isDateClosed = Boolean(dailyRecords[date]?.isClosed);
  const wasOldDateClosed = editingEntry ? Boolean(dailyRecords[editingEntry.date]?.isClosed) : false;
  const parsedAmount = parseAmountInput(amountStr);

  const handleSetTransferDirection = (from: WalletType) => {
    setWallet(from);
    setToWallet(from === 'dakhal' ? 'account' : 'dakhal');
  };

  const handleSwitchType = (nextType: EntryType) => {
    setType(nextType);
    setSuggestedAmountHint(null);
    if (nextType === 'transfer') {
      setToWallet(wallet === 'dakhal' ? 'account' : 'dakhal');
      setSelectedLabelIds([]);
    } else {
      setSelectedLabelIds((prev) =>
        prev.filter((id) => {
          const lbl = labelsMap[id];
          if (!lbl) return false;
          const k = lbl.kind ?? 'out';
          return k === 'both' || k === nextType;
        })
      );
      setNewLabelColor(nextType === 'in' ? '#059669' : '#DC2626');
      setNewLabelKind(nextType === 'in' ? 'in' : 'out');
    }
  };

  const toggleLabelSelection = (id: string) => {
    setSelectedLabelIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleApplySuggestion = (s: HistorySuggestion) => {
    setDescription(s.text);
    setWallet(s.lastWallet);
    if (type !== 'transfer' && s.lastLabelId && labelsMap[s.lastLabelId] && !labelsMap[s.lastLabelId].archived) {
      setSelectedLabelIds((prev) => (prev.includes(s.lastLabelId!) ? prev : [...prev, s.lastLabelId!]));
    }
    if (!amountStr.trim() && s.lastAmount > 0) {
      setSuggestedAmountHint(s.lastAmount);
    }
    if (parsedAmount <= 0) {
      amountRef.current?.focus();
    }
  };

  const handleCreateInlineLabel = async () => {
    const trimmed = newLabelName.trim();
    if (!trimmed) return;
    const existingMatch = activeLabels.find((l) => l.name.toLowerCase() === trimmed.toLowerCase());
    if (existingMatch) {
      setSelectedLabelIds((prev) => (prev.includes(existingMatch.id) ? prev : [...prev, existingMatch.id]));
      setShowNewLabel(false);
      setNewLabelName('');
      setNewLabelUrdu('');
      return;
    }
    const created = await createLabel(trimmed, newLabelColor, newLabelUrdu, newLabelKind);
    setSelectedLabelIds((prev) => [...prev, created.id]);
    setShowNewLabel(false);
    setNewLabelName('');
    setNewLabelUrdu('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedAmount <= 0) {
      setError(t.enterValidAmount);
      amountRef.current?.focus();
      return;
    }
    setSaving(true);
    try {
      await saveEntry({
        id: editingEntry?.id,
        type,
        amount: parsedAmount,
        wallet,
        toWallet: type === 'transfer' ? toWallet : undefined,
        labelIds: type !== 'transfer' ? selectedLabelIds : [],
        labelId: type !== 'transfer' ? (selectedLabelIds[0] ?? null) : null,
        description,
        date,
        time,
        editNote,
      });
      closeEntryModal();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingEntry) return;
    setSaving(true);
    try {
      await deleteEntry(editingEntry);
      closeEntryModal();
    } finally {
      setSaving(false);
    }
  };

  const accentBtn =
    type === 'in'
      ? 'bg-emerald-600 hover:bg-emerald-700'
      : type === 'out'
        ? 'bg-rose-600 hover:bg-rose-700'
        : 'bg-[#141518] hover:bg-neutral-800';

  const amountRing =
    type === 'in'
      ? 'border-emerald-500/40 focus-within:border-emerald-600 bg-emerald-50/35'
      : type === 'out'
        ? 'border-rose-500/40 focus-within:border-rose-600 bg-rose-50/35'
        : 'border-neutral-300 focus-within:border-[#141518] bg-[#F5F6F8]';

  return (
    <div
      style={vvBox ? { top: `${vvBox.top}px`, height: `${vvBox.height}px` } : undefined}
      className={`fixed left-0 right-0 z-50 flex items-end justify-center bg-[#141518]/45 backdrop-blur-[2px] animate-fade-in sm:items-center sm:p-4 ${
        vvBox ? '' : 'inset-0'
      }`}
      onClick={closeEntryModal}
      role="dialog"
      aria-modal="true"
      aria-label={editingEntry ? t.editEntry : t.newEntry}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[calc(100%-8px)] w-full max-w-[480px] flex-col overflow-hidden rounded-t-[26px] bg-white shadow-sheet animate-slide-up sm:max-h-[90dvh] sm:rounded-[26px]"
      >
        {/* Compact Sticky Header with live Date & Time pill */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#EEF0F4] px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <h2 className="text-[15px] font-bold text-[#141518] whitespace-nowrap">
              {editingEntry ? t.editEntry : t.newEntry}
            </h2>
            <button
              type="button"
              onClick={() => setShowDateTimePickers((v) => !v)}
              className="inline-flex h-7 items-center gap-1 rounded-full bg-[#F5F6F8] px-2.5 text-[11px] font-semibold text-neutral-700 hover:bg-neutral-200 whitespace-nowrap"
              title={t.changeDateTime}
            >
              <Clock className="h-3 w-3 text-neutral-500" />
              <span>{formatDisplayDate(date, { short: true })}</span>
              <span className="text-neutral-400">·</span>
              <span>{formatTime12h(time)}</span>
              <ChevronDown
                className={`h-3 w-3 text-neutral-400 transition-transform ${
                  showDateTimePickers ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>
          <button
            type="button"
            onClick={closeEntryModal}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F5F6F8] text-neutral-500 hover:bg-neutral-200"
            aria-label={t.close}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body — Typed fields & Suggestions placed cleanly near the TOP above the keyboard */}
        <div ref={scrollBodyRef} className="flex-1 space-y-2.5 overflow-y-auto px-4 py-2.5">
          {showDateTimePickers && (
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#EAECEF] bg-[#F8F9FB] p-2.5 animate-pop-in">
              <div>
                <label className="mb-1 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                  <Calendar className="h-3 w-3" />
                  {t.date}
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value || getTodayISO())}
                  className="w-full rounded-lg border border-[#E2E5EC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#141518] focus:border-[#141518] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                  <Clock className="h-3 w-3" />
                  {t.time}
                </label>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value || getCurrentTimeHHMM())}
                  className="w-full rounded-lg border border-[#E2E5EC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#141518] focus:border-[#141518] focus:outline-none"
                />
              </div>
            </div>
          )}

          {(isDateClosed || wasOldDateClosed) && (
            <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>{t.closedDayAuditWarn}</span>
            </div>
          )}

          {/* 1. Compact Type Switcher */}
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#F2F4F7] p-1">
            {(
              [
                {
                  id: 'in' as const,
                  label: isUrdu ? 'Paisa Aaya' : 'Money In',
                  icon: ArrowDownLeft,
                  activeCls: 'bg-emerald-600 text-white shadow-sm',
                },
                {
                  id: 'out' as const,
                  label: isUrdu ? 'Paisa Gaya' : 'Money Go',
                  icon: ArrowUpRight,
                  activeCls: 'bg-rose-600 text-white shadow-sm',
                },
                {
                  id: 'transfer' as const,
                  label: t.transfer,
                  icon: ArrowLeftRight,
                  activeCls: 'bg-[#141518] text-[#CEF560] shadow-sm',
                },
              ]
            ).map(({ id, label, icon: Icon, activeCls }) => {
              const active = type === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSwitchType(id)}
                  className={`flex h-8 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-1 text-[11.5px] font-bold transition-all ${
                    active ? activeCls : 'text-neutral-600 hover:text-[#141518]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 stroke-[2.5]" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* 2. Amount Input (Right at the top, always above keyboard!) */}
          <div>
            <div
              className={`flex items-center gap-2 rounded-2xl border-2 px-3 py-2 transition-colors focus-within:bg-white ${amountRing}`}
            >
              <span className="text-sm font-bold text-neutral-400">Rs.</span>
              <input
                ref={amountRef}
                type="text"
                inputMode="decimal"
                enterKeyHint="next"
                autoComplete="off"
                placeholder={t.amountPlaceholder}
                value={amountStr}
                onFocus={(e) => keepFieldAboveKeyboard(e.currentTarget)}
                onChange={(e) => {
                  setAmountStr(e.target.value.replace(/[^0-9.,]/g, ''));
                  setSuggestedAmountHint(null);
                  if (error) setError('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    descRef.current?.focus();
                  }
                }}
                className="min-w-0 flex-1 bg-transparent text-2xl font-bold tracking-tight text-[#141518] placeholder:text-neutral-300 focus:outline-none tabular-nums"
              />
              {parsedAmount > 0 ? (
                <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-neutral-600 ring-1 ring-[#E2E5EC] tabular-nums">
                  {formatPKR(parsedAmount)}
                </span>
              ) : suggestedAmountHint ? (
                <button
                  type="button"
                  onClick={() => {
                    setAmountStr(String(suggestedAmountHint));
                    setSuggestedAmountHint(null);
                  }}
                  className="shrink-0 rounded-full bg-[#141518] px-2.5 py-1 text-[11px] font-bold text-[#CEF560] tabular-nums"
                >
                  Use {formatPKR(suggestedAmountHint)}
                </button>
              ) : null}
            </div>
            {error && <p className="mt-1 text-[11px] font-semibold text-rose-600">{error}</p>}
          </div>

          {/* 3. Details / Note Input + Smart History Auto-Suggestions (RIGHT BELOW AMOUNT, always visible above keyboard!) */}
          <div className="space-y-1.5">
            <input
              ref={descRef}
              type="text"
              inputMode="text"
              enterKeyHint="done"
              autoComplete="on"
              autoCorrect="on"
              autoCapitalize="sentences"
              spellCheck={true}
              placeholder={
                type === 'in'
                  ? isUrdu
                    ? 'Details / Wajah (e.g. Ali store wasooli)'
                    : 'Details / client (e.g. Ali store collection)'
                  : type === 'out'
                    ? isUrdu
                      ? 'Details / Kharch (e.g. Chai, Bijli bill, Maal)'
                      : 'Details (e.g. Tea, Electricity bill, Stock)'
                    : t.transferDescPlaceholder
              }
              value={description}
              onFocus={(e) => keepFieldAboveKeyboard(e.currentTarget)}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={120}
              className="w-full rounded-xl border border-[#E2E5EC] bg-[#F8F9FB] px-3 py-2.5 text-[14px] font-medium text-[#141518] placeholder:text-neutral-400 focus:border-[#141518] focus:bg-white focus:outline-none"
            />

            {suggestions.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                {suggestions.map((s) => (
                  <button
                    key={s.text}
                    type="button"
                    onClick={() => handleApplySuggestion(s)}
                    className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-[#F2F4F7] px-2.5 text-[11px] font-semibold text-neutral-700 ring-1 ring-[#E2E5EC] transition-colors hover:bg-neutral-200 active:scale-95"
                  >
                    <span className="whitespace-nowrap">{s.text}</span>
                    {s.count > 1 && (
                      <span className="rounded-full bg-white px-1 text-[9.5px] font-bold text-neutral-400">
                        {s.count}×
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 4. Compact Wallet / Transfer Pills */}
          {type !== 'transfer' ? (
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'dakhal' as const, title: t.dakhal, sub: t.dakhalSub, icon: Banknote },
                  { id: 'account' as const, title: t.account, sub: t.accountSub, icon: Smartphone },
                ]
              ).map(({ id, title, sub, icon: Icon }) => {
                const active = wallet === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setWallet(id)}
                    className={`flex h-9 items-center justify-center gap-1.5 rounded-xl border px-2 transition-all ${
                      active
                        ? id === 'dakhal'
                          ? 'border-[#141518] bg-[#CEF560] text-[#141518] shadow-sm'
                          : 'border-[#141518] bg-[#141518] text-white shadow-sm'
                        : 'border-[#E2E5EC] bg-white text-neutral-700 hover:border-neutral-300'
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        active ? (id === 'dakhal' ? 'text-[#141518]' : 'text-[#CEF560]') : 'text-neutral-500'
                      }`}
                    />
                    <span className="text-[12px] font-bold whitespace-nowrap">{title}</span>
                    <span
                      className={`text-[10px] whitespace-nowrap ${
                        active ? (id === 'dakhal' ? 'text-[#141518]/75' : 'text-neutral-300') : 'text-neutral-400'
                      }`}
                    >
                      ({sub})
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-1">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleSetTransferDirection('dakhal')}
                  className={`flex h-10 flex-col items-center justify-center rounded-xl border px-2 transition-all ${
                    wallet === 'dakhal'
                      ? 'border-[#141518] bg-[#F0FAD2] text-[#141518]'
                      : 'border-[#E2E5EC] bg-white text-neutral-600'
                  }`}
                >
                  <span className="text-[12px] font-bold whitespace-nowrap">Dakhal → Account</span>
                  <span className="text-[9.5px] opacity-80">{t.depositHint}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSetTransferDirection('account')}
                  className={`flex h-10 flex-col items-center justify-center rounded-xl border px-2 transition-all ${
                    wallet === 'account'
                      ? 'border-[#141518] bg-[#F0FAD2] text-[#141518]'
                      : 'border-[#E2E5EC] bg-white text-neutral-600'
                  }`}
                >
                  <span className="text-[12px] font-bold whitespace-nowrap">Account → Dakhal</span>
                  <span className="text-[9.5px] opacity-80">{t.withdrawHint}</span>
                </button>
              </div>
              <p className="text-center text-[10px] text-neutral-400">{t.transferNoteHint}</p>
            </div>
          )}

          {/* 5. Compact Labels Row */}
          {type !== 'transfer' && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10.5px] font-semibold text-neutral-400">
                <span>
                  {isUrdu ? 'Labels (1 ya zyada chunein)' : 'Labels (optional · recent first)'}
                </span>
                {selectedLabelIds.length > 0 && (
                  <span className="rounded-full bg-[#141518] px-1.5 py-0.5 text-[9.5px] font-bold text-[#CEF560] tabular-nums">
                    {selectedLabelIds.length}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                {visibleLabels.map((lbl) => {
                  const selected = selectedLabelIds.includes(lbl.id);
                  const display = getLocalizedLabelName(lbl, language);
                  return (
                    <button
                      key={lbl.id}
                      type="button"
                      onClick={() => toggleLabelSelection(lbl.id)}
                      className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold transition-all active:scale-95"
                      style={
                        selected
                          ? { backgroundColor: lbl.color, borderColor: lbl.color, color: '#FFFFFF' }
                          : {
                              backgroundColor: hexToRgba(lbl.color, 0.08),
                              borderColor: hexToRgba(lbl.color, 0.28),
                              color: lbl.color,
                            }
                      }
                    >
                      {selected ? (
                        <Check className="h-3 w-3 stroke-[2.8]" />
                      ) : (
                        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: lbl.color }} />
                      )}
                      <span className="whitespace-nowrap">{display}</span>
                    </button>
                  );
                })}

                {editingEntry &&
                  editingEntry.labelSnapshots &&
                  editingEntry.labelSnapshots
                    .filter((s) => !visibleLabels.some((l) => l.id === s.id))
                    .map((s) => (
                      <span
                        key={s.id}
                        className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold text-white"
                        style={{
                          backgroundColor: s.color || '#64748B',
                          borderColor: s.color || '#64748B',
                        }}
                      >
                        <Check className="h-3 w-3" />
                        {s.name}
                      </span>
                    ))}

                <button
                  type="button"
                  onClick={() => setShowNewLabel((v) => !v)}
                  className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full border border-dashed border-neutral-300 bg-white px-2.5 text-[11px] font-semibold text-neutral-600"
                >
                  <Plus className="h-3 w-3" />
                  {t.newLabelBtn}
                </button>
              </div>

              {showNewLabel && (
                <div className="space-y-2 rounded-xl border border-[#EAECEF] bg-[#F8F9FB] p-2.5 animate-pop-in">
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      placeholder={t.englishNameLabel}
                      value={newLabelName}
                      onFocus={(e) => keepFieldAboveKeyboard(e.currentTarget)}
                      onChange={(e) => setNewLabelName(e.target.value)}
                      maxLength={28}
                      className="rounded-lg border border-[#E2E5EC] bg-white px-2.5 py-1.5 text-xs font-medium focus:border-[#141518] focus:outline-none"
                    />
                    <input
                      type="text"
                      placeholder="Urdu / Roman Urdu"
                      value={newLabelUrdu}
                      onFocus={(e) => keepFieldAboveKeyboard(e.currentTarget)}
                      onChange={(e) => setNewLabelUrdu(e.target.value)}
                      maxLength={28}
                      className="rounded-lg border border-[#E2E5EC] bg-white px-2.5 py-1.5 text-xs font-medium focus:border-[#141518] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'out' as const, label: 'Money Go' },
                        { id: 'in' as const, label: 'Money In' },
                        { id: 'both' as const, label: 'Both' },
                      ]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setNewLabelKind(opt.id)}
                        className={`h-7 rounded-lg text-[10.5px] font-bold transition-colors ${
                          newLabelKind === opt.id
                            ? 'bg-[#141518] text-white'
                            : 'bg-white text-neutral-600 ring-1 ring-[#E2E5EC]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex gap-1.5">
                      {LABEL_COLOR_PALETTE.slice(0, 7).map((c) => (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={() => setNewLabelColor(c.hex)}
                          className={`h-5 w-5 rounded-full ${
                            newLabelColor === c.hex ? 'scale-110 ring-2 ring-[#141518] ring-offset-1' : ''
                          }`}
                          style={{ backgroundColor: c.hex }}
                          aria-label={c.name}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={handleCreateInlineLabel}
                      disabled={!newLabelName.trim()}
                      className="rounded-lg bg-[#141518] px-3 py-1 text-xs font-bold text-white disabled:opacity-40"
                    >
                      {t.save}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Audit reason & history when editing */}
          {editingEntry && (
            <div className="space-y-2 rounded-xl border border-[#EAECEF] bg-[#F8F9FB] p-2.5">
              <input
                type="text"
                placeholder={t.auditReasonPlaceholder}
                value={editNote}
                onFocus={(e) => keepFieldAboveKeyboard(e.currentTarget)}
                onChange={(e) => setEditNote(e.target.value)}
                maxLength={100}
                className="w-full rounded-lg border border-[#E2E5EC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#141518] placeholder:text-neutral-400 focus:border-[#141518] focus:outline-none"
              />
              {editingEntry.editHistory && editingEntry.editHistory.length > 0 && (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowAuditLog((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-600"
                  >
                    <History className="h-3 w-3" />
                    {t.editHistory} ({editingEntry.editHistory.length})
                  </button>
                  {showAuditLog && (
                    <div className="mt-1.5 space-y-1 border-t border-[#E2E5EC] pt-1.5">
                      {[...editingEntry.editHistory].reverse().map((item, idx) => (
                        <div key={idx} className="rounded-lg bg-white px-2 py-1 text-[10.5px] ring-1 ring-[#EAECEF]">
                          <div className="flex justify-between gap-2">
                            <span className="font-semibold text-neutral-700">{item.note}</span>
                            <span className="shrink-0 text-neutral-400">{formatAuditTimestamp(item.editedAt)}</span>
                          </div>
                          <p className="text-neutral-500">{item.summary}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Footer Action Bar — always pinned cleanly above the keyboard */}
        <div className="shrink-0 border-t border-[#EEF0F4] bg-white px-4 py-2 safe-bottom">
          <div className="flex items-center gap-2">
            {editingEntry && !confirmDelete && (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
                aria-label={t.delete}
              >
                <Trash2 className="h-[17px] w-[17px]" />
              </button>
            )}

            {confirmDelete ? (
              <div className="flex w-full gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="h-10 flex-1 rounded-xl border border-[#E2E5EC] bg-white text-xs font-semibold text-neutral-700"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={saving}
                  className="h-10 flex-1 rounded-xl bg-rose-600 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  {t.confirmDelete}
                </button>
              </div>
            ) : (
              <button
                type="submit"
                disabled={saving}
                className={`h-10 w-full rounded-xl text-[14px] font-bold text-white shadow-sm transition-transform active:scale-[0.99] disabled:opacity-60 ${accentBtn}`}
              >
                {saving
                  ? t.saving
                  : editingEntry
                    ? t.saveChanges
                    : type === 'in'
                      ? t.saveMoneyIn
                      : type === 'out'
                        ? (isUrdu ? t.saveMoneyOut : 'Save Money Go')
                        : t.saveTransfer}
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
};
