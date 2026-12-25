import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Calendar,
  Check,
  Clock,
  History,
  Plus,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { EntryType, WalletType } from '../types';
import { useHisaab } from '../context/HisaabContext';
import {
  LABEL_COLOR_PALETTE,
  formatAuditTimestamp,
  formatPKR,
  getCurrentTimeHHMM,
  getTodayISO,
  hexToRgba,
  parseAmountInput,
} from '../utils/format';

export const EntryModal: React.FC = () => {
  const {
    entryModalOpen,
    editingEntry,
    entryDefaultType,
    entryDateOverride,
    closeEntryModal,
    activeLabels,
    labelsMap,
    dailyRecords,
    saveEntry,
    deleteEntry,
    createLabel,
  } = useHisaab();

  const [type, setType] = useState<EntryType>('out');
  const [amountStr, setAmountStr] = useState('');
  const [wallet, setWallet] = useState<WalletType>('dakhal');
  const [toWallet, setToWallet] = useState<WalletType>('account');
  const [labelId, setLabelId] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [time, setTime] = useState(getCurrentTimeHHMM());
  const [editNote, setEditNote] = useState('');

  // Inline new label creation
  const [showNewLabel, setShowNewLabel] = useState(false);
  const [newLabelName, setNewLabelName] = useState('');
  const [newLabelColor, setNewLabelColor] = useState(LABEL_COLOR_PALETTE[5].hex);

  // Confirm delete state
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showAuditLog, setShowAuditLog] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const amountRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!entryModalOpen) return;
    setError('');
    setConfirmDelete(false);
    setShowNewLabel(false);
    setShowAuditLog(false);
    setEditNote('');
    setNewLabelName('');

    if (editingEntry) {
      setType(editingEntry.type);
      setAmountStr(String(editingEntry.amount));
      setWallet(editingEntry.wallet);
      setToWallet(editingEntry.toWallet ?? (editingEntry.wallet === 'dakhal' ? 'account' : 'dakhal'));
      setLabelId(editingEntry.labelId ?? null);
      setDescription(editingEntry.description);
      setDate(editingEntry.date);
      setTime(editingEntry.time);
    } else {
      setType(entryDefaultType);
      setAmountStr('');
      setWallet('dakhal');
      setToWallet('account');
      setLabelId(null);
      setDescription('');
      setDate(entryDateOverride || getTodayISO());
      setTime(getCurrentTimeHHMM());
    }

    const timer = setTimeout(() => {
      if (!editingEntry) amountRef.current?.focus();
    }, 180);
    return () => clearTimeout(timer);
  }, [entryModalOpen, editingEntry, entryDefaultType, entryDateOverride]);

  if (!entryModalOpen) return null;

  const isDateClosed = Boolean(dailyRecords[date]?.isClosed);
  const wasOldDateClosed = editingEntry ? Boolean(dailyRecords[editingEntry.date]?.isClosed) : false;
  const parsedAmount = parseAmountInput(amountStr);

  const handleSetTransferDirection = (from: WalletType) => {
    setWallet(from);
    setToWallet(from === 'dakhal' ? 'account' : 'dakhal');
  };

  const handleCreateInlineLabel = async () => {
    const trimmed = newLabelName.trim();
    if (!trimmed) return;
    const existingMatch = activeLabels.find((l) => l.name.toLowerCase() === trimmed.toLowerCase());
    if (existingMatch) {
      setLabelId(existingMatch.id);
      setShowNewLabel(false);
      setNewLabelName('');
      return;
    }
    const created = await createLabel(trimmed, newLabelColor);
    setLabelId(created.id);
    setShowNewLabel(false);
    setNewLabelName('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedAmount <= 0) {
      setError('Enter a valid amount greater than 0.');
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
        labelId: type === 'out' ? labelId : null,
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
        ? 'bg-red-600 hover:bg-red-700'
        : 'bg-blue-600 hover:bg-blue-700';

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-slate-900/50 backdrop-blur-[2px] animate-fade-in sm:items-center sm:p-4"
      onClick={closeEntryModal}
      role="dialog"
      aria-modal="true"
      aria-label={editingEntry ? 'Edit Entry' : 'Add Entry'}
    >
      <div
        className="max-h-[92dvh] w-full max-w-[480px] overflow-y-auto rounded-t-[28px] bg-white shadow-sheet animate-slide-up sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle */}
        <div className="flex justify-center pt-2.5 sm:hidden">
          <div className="h-1.5 w-10 rounded-full bg-slate-200" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 pb-3 pt-3.5">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {editingEntry ? 'Edit Entry' : 'New Entry'}
            </h2>
            {editingEntry && (
              <p className="text-xs font-medium text-slate-400">
                Changes are saved with an audit timestamp
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={closeEntryModal}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-5 pb-6 safe-bottom">
          {/* Closed day audit notice */}
          {(isDateClosed || wasOldDateClosed) && (
            <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 px-3 py-2.5 text-xs text-amber-800 ring-1 ring-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <p>
                <span className="font-semibold">Closed day:</span> This change will be recorded in the audit trail and flag the closing check for re-verification.
              </p>
            </div>
          )}

          {/* 3 Entry Type Tabs */}
          <div className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1">
            {(
              [
                { id: 'in' as const, label: 'Money In', icon: ArrowDownLeft, activeCls: 'bg-emerald-600 text-white shadow-sm' },
                { id: 'out' as const, label: 'Money Out', icon: ArrowUpRight, activeCls: 'bg-red-600 text-white shadow-sm' },
                { id: 'transfer' as const, label: 'Transfer', icon: ArrowLeftRight, activeCls: 'bg-blue-600 text-white shadow-sm' },
              ]
            ).map(({ id, label, icon: Icon, activeCls }) => {
              const active = type === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setType(id);
                    if (id === 'transfer') {
                      setToWallet(wallet === 'dakhal' ? 'account' : 'dakhal');
                    }
                  }}
                  className={`flex min-h-[42px] items-center justify-center gap-1 whitespace-nowrap rounded-xl px-1.5 text-[12px] font-semibold transition-all ${
                    active ? activeCls : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 stroke-[2.3]" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* Amount Input */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
              Amount (PKR)
            </label>
            <div
              className={`flex items-center gap-2 rounded-2xl border-2 bg-slate-50/70 px-4 py-3 transition-colors focus-within:bg-white ${
                type === 'in'
                  ? 'border-slate-200 focus-within:border-emerald-500'
                  : type === 'out'
                    ? 'border-slate-200 focus-within:border-red-500'
                    : 'border-slate-200 focus-within:border-blue-500'
              }`}
            >
              <span className="text-xl font-bold text-slate-400">Rs.</span>
              <input
                ref={amountRef}
                type="text"
                inputMode="decimal"
                placeholder="0"
                value={amountStr}
                onChange={(e) => {
                  const val = e.target.value.replace(/[^0-9.,]/g, '');
                  setAmountStr(val);
                  if (error) setError('');
                }}
                className="w-full bg-transparent text-3xl font-bold tracking-tight text-slate-900 placeholder:text-slate-300 focus:outline-none tabular-nums"
              />
            </div>
            {parsedAmount > 0 && (
              <p className="mt-1 text-right text-xs font-medium text-slate-400 tabular-nums">
                {formatPKR(parsedAmount)}
              </p>
            )}
            {error && <p className="mt-1 text-xs font-semibold text-red-600">{error}</p>}
          </div>

          {/* Wallet Selector OR Transfer Direction */}
          {type !== 'transfer' ? (
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                Wallet
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'dakhal' as const, title: 'Dakhal', sub: 'Cash drawer', icon: Banknote },
                    { id: 'account' as const, title: 'Account', sub: 'JazzCash / digital', icon: Smartphone },
                  ]
                ).map(({ id, title, sub, icon: Icon }) => {
                  const active = wallet === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setWallet(id)}
                      className={`flex min-h-[58px] items-center gap-2.5 rounded-2xl border-2 px-3.5 py-2.5 text-left transition-all ${
                        active
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          active ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        <Icon className="h-[18px] w-[18px]" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold leading-tight">{title}</p>
                        <p className={`text-[11px] leading-tight ${active ? 'text-slate-300' : 'text-slate-400'}`}>
                          {sub}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                Transfer Direction
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleSetTransferDirection('dakhal')}
                  className={`flex min-h-[58px] flex-col items-center justify-center rounded-2xl border-2 px-3 py-2 transition-all ${
                    wallet === 'dakhal'
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <span className="text-sm font-bold">Dakhal → Account</span>
                  <span className="text-[11px] opacity-80">Deposit cash</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSetTransferDirection('account')}
                  className={`flex min-h-[58px] flex-col items-center justify-center rounded-2xl border-2 px-3 py-2 transition-all ${
                    wallet === 'account'
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <span className="text-sm font-bold">Account → Dakhal</span>
                  <span className="text-[11px] opacity-80">Withdraw cash</span>
                </button>
              </div>
              <p className="mt-1.5 text-[11px] font-medium text-slate-500">
                Internal transfers keep Combined Amount and Total Went Out unchanged.
              </p>
            </div>
          )}

          {/* Label Selector (Money Out only) */}
          {type === 'out' && (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Label
                </label>
                {labelId && (
                  <button
                    type="button"
                    onClick={() => setLabelId(null)}
                    className="text-[11px] font-semibold text-slate-500 hover:text-slate-800"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {activeLabels.map((lbl) => {
                  const selected = labelId === lbl.id;
                  return (
                    <button
                      key={lbl.id}
                      type="button"
                      onClick={() => setLabelId(selected ? null : lbl.id)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[13px] font-semibold transition-all active:scale-95"
                      style={
                        selected
                          ? {
                              backgroundColor: lbl.color,
                              borderColor: lbl.color,
                              color: '#FFFFFF',
                            }
                          : {
                              backgroundColor: hexToRgba(lbl.color, 0.08),
                              borderColor: hexToRgba(lbl.color, 0.25),
                              color: lbl.color,
                            }
                      }
                    >
                      {selected ? (
                        <Check className="h-3.5 w-3.5 stroke-[2.8]" />
                      ) : (
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: lbl.color }} />
                      )}
                      {lbl.name}
                    </button>
                  );
                })}

                {/* Preserve historical label if editing an entry whose label was deleted/archived */}
                {editingEntry &&
                  ((labelId && !activeLabels.some((l) => l.id === labelId)) ||
                    (!labelId && editingEntry.labelSnapshot)) && (
                    <span
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[13px] font-semibold text-white"
                      style={{
                        backgroundColor:
                          (labelId ? labelsMap[labelId]?.color : null) ||
                          editingEntry.labelColorSnapshot ||
                          '#64748B',
                        borderColor:
                          (labelId ? labelsMap[labelId]?.color : null) ||
                          editingEntry.labelColorSnapshot ||
                          '#64748B',
                      }}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {(labelId ? labelsMap[labelId]?.name : null) ||
                        editingEntry.labelSnapshot ||
                        'Saved Label'}
                    </span>
                  )}

                <button
                  type="button"
                  onClick={() => setShowNewLabel((v) => !v)}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-dashed border-slate-300 bg-white px-3 py-1.5 text-[13px] font-semibold text-slate-600 transition-colors hover:border-slate-500 hover:text-slate-900"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Label
                </button>
              </div>

              {/* Inline quick label creator */}
              {showNewLabel && (
                <div className="mt-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-3 animate-pop-in">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Label name (e.g. Fuel, Rent)"
                      value={newLabelName}
                      onChange={(e) => setNewLabelName(e.target.value)}
                      maxLength={28}
                      className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleCreateInlineLabel}
                      disabled={!newLabelName.trim()}
                      className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-40"
                    >
                      Save
                    </button>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {LABEL_COLOR_PALETTE.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => setNewLabelColor(c.hex)}
                        className={`h-6 w-6 rounded-full transition-transform ${
                          newLabelColor === c.hex ? 'scale-110 ring-2 ring-slate-900 ring-offset-2' : ''
                        }`}
                        style={{ backgroundColor: c.hex }}
                        aria-label={c.name}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Description */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
              {type === 'in'
                ? 'Where it came from'
                : type === 'out'
                  ? 'Where it went / note'
                  : 'Description (optional)'}
            </label>
            <input
              type="text"
              placeholder={
                type === 'in'
                  ? 'e.g. Cash sale, JazzCash received'
                  : type === 'out'
                    ? 'e.g. Electricity bill, Tea, Stock payment'
                    : 'e.g. Moved to JazzCash'
              }
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={120}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
            />
          </div>

          {/* Date & Time Pickers (auto-filled, editable) */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <Calendar className="h-3.5 w-3.5" />
                Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value || getTodayISO())}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <Clock className="h-3.5 w-3.5" />
                Time
              </label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value || getCurrentTimeHHMM())}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Edit Audit Note & History */}
          {editingEntry && (
            <div className="space-y-2.5 rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200/80">
              <input
                type="text"
                placeholder="Reason for edit (optional audit note)"
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                maxLength={100}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
              />

              {editingEntry.editHistory && editingEntry.editHistory.length > 0 && (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowAuditLog((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
                  >
                    <History className="h-3.5 w-3.5" />
                    {showAuditLog ? 'Hide' : 'View'} edit history ({editingEntry.editHistory.length})
                  </button>
                  {showAuditLog && (
                    <div className="mt-2 space-y-1.5 border-t border-slate-200 pt-2">
                      {[...editingEntry.editHistory].reverse().map((item, idx) => (
                        <div key={idx} className="rounded-lg bg-white px-2.5 py-1.5 text-[11px] ring-1 ring-slate-100">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-700">{item.note}</span>
                            <span className="shrink-0 text-slate-400">{formatAuditTimestamp(item.editedAt)}</span>
                          </div>
                          <p className="mt-0.5 text-slate-500">{item.summary}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center gap-2.5 pt-1">
            {editingEntry && !confirmDelete && (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-red-200 bg-red-50 text-red-600 transition-colors hover:bg-red-100"
                aria-label="Delete entry"
              >
                <Trash2 className="h-5 w-5" />
              </button>
            )}

            {confirmDelete ? (
              <div className="flex w-full gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="h-12 flex-1 rounded-2xl border border-slate-200 bg-white text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={saving}
                  className="h-12 flex-1 rounded-2xl bg-red-600 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
                >
                  Confirm Delete
                </button>
              </div>
            ) : (
              <button
                type="submit"
                disabled={saving}
                className={`h-12 w-full rounded-2xl text-[15px] font-bold text-white shadow-sm transition-all active:scale-[0.99] disabled:opacity-60 ${accentBtn}`}
              >
                {saving
                  ? 'Saving...'
                  : editingEntry
                    ? 'Save Changes'
                    : type === 'in'
                      ? 'Save Money In'
                      : type === 'out'
                        ? 'Save Money Out'
                        : 'Save Transfer'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
