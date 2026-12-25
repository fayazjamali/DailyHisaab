import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  PencilLine,
  Smartphone,
} from 'lucide-react';
import { useHisaab } from '../context/HisaabContext';
import { roundMoney } from '../utils/calculations';
import {
  addDays,
  formatAuditTimestamp,
  formatDisplayDate,
  formatPKR,
  formatSignedPKR,
  getTodayISO,
  parseAmountInput,
} from '../utils/format';

function diffBadge(diff: number) {
  const clean = roundMoney(diff);
  if (clean === 0) {
    return {
      label: 'Matched',
      cls: 'bg-emerald-100 text-emerald-800',
      textCls: 'text-emerald-700',
    };
  }
  if (clean > 0) {
    return {
      label: 'Over',
      cls: 'bg-blue-100 text-blue-800',
      textCls: 'text-blue-700',
    };
  }
  return {
    label: 'Short',
    cls: 'bg-red-100 text-red-800',
    textCls: 'text-red-700',
  };
}

export const CloseDayView: React.FC = () => {
  const {
    selectedDate,
    setSelectedDate,
    getDaySnapshot,
    confirmOpening,
    openOpeningAdjustModal,
    closeDay,
  } = useHisaab();

  const todayISO = getTodayISO();
  const snap = getDaySnapshot(selectedDate);

  const [actualDakhalStr, setActualDakhalStr] = useState('');
  const [actualAccountStr, setActualAccountStr] = useState('');
  const [closingNote, setClosingNote] = useState('');
  const [editingClose, setEditingClose] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setEditingClose(false);
    if (snap.isClosed && snap.closing) {
      setActualDakhalStr(String(snap.closing.actualDakhal));
      setActualAccountStr(String(snap.closing.actualAccount));
      setClosingNote(snap.closing.note ?? '');
    } else {
      setActualDakhalStr('');
      setActualAccountStr('');
      setClosingNote('');
    }
  }, [selectedDate, snap.isClosed, snap.closing?.closedAt]);

  const hasDakhalInput = actualDakhalStr.trim() !== '';
  const hasAccountInput = actualAccountStr.trim() !== '';
  const actualDakhalVal = hasDakhalInput ? parseAmountInput(actualDakhalStr) : null;
  const actualAccountVal = hasAccountInput ? parseAmountInput(actualAccountStr) : null;

  const liveDiffD = actualDakhalVal !== null ? roundMoney(actualDakhalVal - snap.expectedDakhal) : null;
  const liveDiffA = actualAccountVal !== null ? roundMoney(actualAccountVal - snap.expectedAccount) : null;

  const handleCloseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (actualDakhalVal === null || actualAccountVal === null) return;
    setSaving(true);
    try {
      await closeDay(selectedDate, actualDakhalVal, actualAccountVal, closingNote);
      setEditingClose(false);
    } finally {
      setSaving(false);
    }
  };

  const netTransferD = roundMoney(snap.transferAccountToDakhal - snap.transferDakhalToAccount);
  const netTransferA = roundMoney(snap.transferDakhalToAccount - snap.transferAccountToDakhal);

  const showForm = !snap.isClosed || editingClose;

  return (
    <div className="space-y-4 px-4 pb-36 pt-3 safe-top">
      {/* Header + Date Switcher */}
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Close Day</h1>
          <p className="text-xs font-medium text-slate-500">Opening &amp; reconciliation check</p>
        </div>

        <div className="flex items-center gap-1 rounded-full bg-white p-1 shadow-card ring-1 ring-slate-200/70">
          <button
            type="button"
            onClick={() => setSelectedDate(addDays(selectedDate, -1))}
            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100"
            aria-label="Previous day"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <label className="relative flex cursor-pointer items-center gap-1 px-1.5 text-xs font-bold text-slate-800">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            <span>{formatDisplayDate(selectedDate, { short: true })}</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="sr-only"
              aria-label="Choose closing date"
            />
          </label>
          <button
            type="button"
            onClick={() => setSelectedDate(addDays(selectedDate, 1))}
            disabled={selectedDate === todayISO}
            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 disabled:opacity-30"
            aria-label="Next day"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* === 1. Morning Opening Balance === */}
      <section className="rounded-[24px] bg-white p-4 shadow-card ring-1 ring-slate-100">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">1. Morning Opening</h2>
            <p className="mt-0.5 text-[11px] font-medium text-slate-500">
              {snap.opening.sourceType === 'verified_closing'
                ? `Carried from ${formatDisplayDate(snap.opening.sourceDate || '', { short: true })} verified closing`
                : snap.opening.sourceType === 'manual'
                  ? 'Manually adjusted opening balance'
                  : snap.opening.sourceType === 'unclosed_carry'
                    ? `Carried from ${formatDisplayDate(snap.opening.sourceDate || '', { short: true })} expected balance`
                    : 'First day — starting from Rs. 0'}
            </p>
          </div>
          {snap.opening.confirmed ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
              <CheckCircle2 className="h-3 w-3" />
              Confirmed
            </span>
          ) : (
            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700">
              Pending
            </span>
          )}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-slate-50 p-3">
            <p className="flex items-center gap-1 text-[11px] font-semibold text-slate-500">
              <Banknote className="h-3.5 w-3.5" />
              Dakhal Open
            </p>
            <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
              {formatPKR(snap.opening.dakhal)}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3">
            <p className="flex items-center gap-1 text-[11px] font-semibold text-slate-500">
              <Smartphone className="h-3.5 w-3.5" />
              Account Open
            </p>
            <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
              {formatPKR(snap.opening.account)}
            </p>
          </div>
        </div>

        <div className="mt-3 flex gap-2">
          {!snap.opening.confirmed && (
            <button
              type="button"
              onClick={() => confirmOpening(selectedDate)}
              className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 text-xs font-bold text-white hover:bg-slate-800"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Confirm As-Is
            </button>
          )}
          <button
            type="button"
            onClick={() => openOpeningAdjustModal(selectedDate)}
            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <PencilLine className="h-3.5 w-3.5" />
            Adjust Opening
          </button>
        </div>

        {snap.opening.adjustments.length > 0 && (
          <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3">
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
              Opening Adjustments ({snap.opening.adjustments.length})
            </p>
            {[...snap.opening.adjustments].reverse().map((adj, idx) => (
              <div key={idx} className="rounded-xl bg-slate-50 px-3 py-2 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-700">{adj.note}</span>
                  <span className="shrink-0 text-slate-400">{formatAuditTimestamp(adj.adjustedAt)}</span>
                </div>
                <p className="mt-0.5 text-slate-500 tabular-nums">
                  D: {formatPKR(adj.previousDakhal)} → {formatPKR(adj.newDakhal)} · A:{' '}
                  {formatPKR(adj.previousAccount)} → {formatPKR(adj.newAccount)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Post-close edit warning */}
      {snap.isClosed && snap.hasPostCloseChange && snap.closing && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-bold">Audited change detected after closing</p>
            <p className="mt-0.5 text-amber-800">
              Entries were updated after this day was locked. Current Expected Closing differs from when it was closed — please re-verify below.
            </p>
          </div>
        </div>
      )}

      {/* === 2. Closing Check (Locked Summary OR Active Reconciliation Form) === */}
      {!showForm && snap.closing ? (
        <section className="space-y-3 rounded-[24px] bg-white p-4 shadow-card ring-1 ring-slate-100">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <Lock className="h-4 w-4 text-slate-700" />
                Day Closed &amp; Locked
              </h2>
              <p className="mt-0.5 text-[11px] font-medium text-slate-400">
                Verified {formatAuditTimestamp(snap.closing.closedAt)}
                {snap.closing.revisionCount > 1 ? ` · Rev ${snap.closing.revisionCount}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditingClose(true)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              Re-verify
            </button>
          </div>

          {(
            [
              {
                name: 'Dakhal (Cash Drawer)',
                icon: Banknote,
                expected: snap.expectedDakhal,
                actual: snap.closing.actualDakhal,
                diff: snap.liveDiffDakhal ?? snap.closing.diffDakhalAtClose,
              },
              {
                name: 'Account (JazzCash)',
                icon: Smartphone,
                expected: snap.expectedAccount,
                actual: snap.closing.actualAccount,
                diff: snap.liveDiffAccount ?? snap.closing.diffAccountAtClose,
              },
            ]
          ).map((w) => {
            const badge = diffBadge(w.diff);
            const Icon = w.icon;
            return (
              <div key={w.name} className="rounded-2xl bg-slate-50 p-3.5 ring-1 ring-slate-200/60">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <Icon className="h-3.5 w-3.5" />
                    {w.name}
                  </span>
                  <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${badge.cls}`}>
                    {badge.label}
                  </span>
                </div>
                <div className="mt-2.5 grid grid-cols-3 gap-2 tabular-nums">
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-slate-400">Expected</p>
                    <p className="text-sm font-bold text-slate-900">{formatPKR(w.expected)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-slate-400">Actual</p>
                    <p className="text-sm font-bold text-slate-900">{formatPKR(w.actual)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-semibold uppercase text-slate-400">Difference</p>
                    <p className={`text-sm font-bold ${badge.textCls}`}>
                      {formatSignedPKR(w.diff)}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}

          {snap.closing.note && (
            <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
              <span className="font-semibold text-slate-800">Note:</span> {snap.closing.note}
            </div>
          )}
        </section>
      ) : (
        <form onSubmit={handleCloseSubmit} className="space-y-3">
          {/* Dakhal Reconciliation Card */}
          <div className="rounded-[24px] bg-white p-4 shadow-card ring-1 ring-slate-100">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 whitespace-nowrap text-sm font-bold text-slate-900">
                <Banknote className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>Dakhal Check</span>
                <span className="text-[11px] font-medium text-slate-400">(Drawer)</span>
              </h2>
              <button
                type="button"
                onClick={() => setActualDakhalStr(String(snap.expectedDakhal))}
                className="shrink-0 whitespace-nowrap rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-200"
              >
                Use expected
              </button>
            </div>

            {/* Transparent Formula Breakdown */}
            <div className="mt-3 space-y-1.5 rounded-2xl bg-slate-50 p-3 text-xs tabular-nums">
              <div className="flex justify-between text-slate-500">
                <span>Opening Balance</span>
                <span className="font-semibold text-slate-800">{formatPKR(snap.opening.dakhal)}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>+ Money In</span>
                <span className="font-semibold text-emerald-600">+{formatPKR(snap.dakhalIn)}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>− Money Out</span>
                <span className="font-semibold text-red-600">-{formatPKR(snap.dakhalOut)}</span>
              </div>
              {netTransferD !== 0 && (
                <div className="flex justify-between text-slate-500">
                  <span>± Internal Transfers</span>
                  <span className="font-semibold text-blue-600">{formatSignedPKR(netTransferD)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-bold text-slate-900">
                <span>Expected Closing</span>
                <span>{formatPKR(snap.expectedDakhal)}</span>
              </div>
            </div>

            <div className="mt-3">
              <label className="mb-1.5 block text-xs font-semibold text-slate-500">
                Actual Counted Cash in Dakhal
              </label>
              <div className="flex items-center gap-2 rounded-2xl border-2 border-slate-200 bg-slate-50/70 px-3.5 py-2.5 focus-within:border-slate-900 focus-within:bg-white">
                <span className="text-base font-bold text-slate-400">Rs.</span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Enter counted cash"
                  value={actualDakhalStr}
                  onChange={(e) => setActualDakhalStr(e.target.value.replace(/[^0-9.,]/g, ''))}
                  className="w-full bg-transparent text-xl font-bold text-slate-900 placeholder:text-sm placeholder:font-medium placeholder:text-slate-400 focus:outline-none tabular-nums"
                />
              </div>
            </div>

            {liveDiffD !== null && (
              <div className="mt-2.5 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${diffBadge(liveDiffD).cls}`}>
                  {diffBadge(liveDiffD).label}
                </span>
                <span className={`text-base font-bold tabular-nums ${diffBadge(liveDiffD).textCls}`}>
                  {formatSignedPKR(liveDiffD)}
                </span>
              </div>
            )}
          </div>

          {/* Account Reconciliation Card */}
          <div className="rounded-[24px] bg-white p-4 shadow-card ring-1 ring-slate-100">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 whitespace-nowrap text-sm font-bold text-slate-900">
                <Smartphone className="h-4 w-4 shrink-0 text-blue-600" />
                <span>Account Check</span>
                <span className="text-[11px] font-medium text-slate-400">(JazzCash)</span>
              </h2>
              <button
                type="button"
                onClick={() => setActualAccountStr(String(snap.expectedAccount))}
                className="shrink-0 whitespace-nowrap rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-200"
              >
                Use expected
              </button>
            </div>

            {/* Transparent Formula Breakdown */}
            <div className="mt-3 space-y-1.5 rounded-2xl bg-slate-50 p-3 text-xs tabular-nums">
              <div className="flex justify-between text-slate-500">
                <span>Opening Balance</span>
                <span className="font-semibold text-slate-800">{formatPKR(snap.opening.account)}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>+ Money In</span>
                <span className="font-semibold text-emerald-600">+{formatPKR(snap.accountIn)}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>− Money Out</span>
                <span className="font-semibold text-red-600">-{formatPKR(snap.accountOut)}</span>
              </div>
              {netTransferA !== 0 && (
                <div className="flex justify-between text-slate-500">
                  <span>± Internal Transfers</span>
                  <span className="font-semibold text-blue-600">{formatSignedPKR(netTransferA)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-bold text-slate-900">
                <span>Expected Closing</span>
                <span>{formatPKR(snap.expectedAccount)}</span>
              </div>
            </div>

            <div className="mt-3">
              <label className="mb-1.5 block text-xs font-semibold text-slate-500">
                Actual Balance Shown in Account
              </label>
              <div className="flex items-center gap-2 rounded-2xl border-2 border-slate-200 bg-slate-50/70 px-3.5 py-2.5 focus-within:border-slate-900 focus-within:bg-white">
                <span className="text-base font-bold text-slate-400">Rs.</span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Enter JazzCash balance"
                  value={actualAccountStr}
                  onChange={(e) => setActualAccountStr(e.target.value.replace(/[^0-9.,]/g, ''))}
                  className="w-full bg-transparent text-xl font-bold text-slate-900 placeholder:text-sm placeholder:font-medium placeholder:text-slate-400 focus:outline-none tabular-nums"
                />
              </div>
            </div>

            {liveDiffA !== null && (
              <div className="mt-2.5 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${diffBadge(liveDiffA).cls}`}>
                  {diffBadge(liveDiffA).label}
                </span>
                <span className={`text-base font-bold tabular-nums ${diffBadge(liveDiffA).textCls}`}>
                  {formatSignedPKR(liveDiffA)}
                </span>
              </div>
            )}
          </div>

          {/* Closing Note & Submit */}
          <div className="space-y-2.5 rounded-[24px] bg-white p-4 shadow-card ring-1 ring-slate-100">
            <input
              type="text"
              placeholder="Closing note (optional)"
              value={closingNote}
              onChange={(e) => setClosingNote(e.target.value)}
              maxLength={140}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
            />
            <div className="flex gap-2">
              {editingClose && (
                <button
                  type="button"
                  onClick={() => setEditingClose(false)}
                  className="h-12 flex-1 rounded-2xl border border-slate-200 bg-white text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={saving || actualDakhalVal === null || actualAccountVal === null}
                className="inline-flex h-12 flex-[2] items-center justify-center gap-2 rounded-2xl bg-slate-900 text-[15px] font-bold text-white shadow-sm transition-all hover:bg-slate-800 disabled:opacity-40"
              >
                <Lock className="h-4 w-4" />
                {saving ? 'Locking...' : snap.isClosed ? 'Update Verified Closing' : 'Close & Lock Day'}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
};
