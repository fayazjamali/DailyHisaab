import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  Settings2,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import { useHisaab } from '../context/HisaabContext';
import { EntryRow } from '../components/EntryRow';
import { getEntryDisplayLabel, roundMoney } from '../utils/calculations';
import {
  UNCATEGORIZED_COLOR,
  UNCATEGORIZED_LABEL_ID,
  UNCATEGORIZED_LABEL_NAME,
  addDays,
  formatDisplayDate,
  formatPKR,
  getTodayISO,
  hexToRgba,
} from '../utils/format';

export const HomeView: React.FC = () => {
  const {
    selectedDate,
    setSelectedDate,
    getDaySnapshot,
    activeLabels,
    labelsMap,
    openEditEntryModal,
    openNewEntryModal,
    openOpeningAdjustModal,
    confirmOpening,
    openSettingsLabels,
    jumpToCloseDate,
  } = useHisaab();

  const [highlightedLabelId, setHighlightedLabelId] = useState<string | null>(null);

  const todayISO = getTodayISO();
  const isToday = selectedDate === todayISO;
  const snap = getDaySnapshot(selectedDate);

  // Build label chip options for the active day (all active labels + any historical/uncategorized used today)
  const labelChips = useMemo(() => {
    const outTotals = new Map<string, { total: number; count: number; name: string; color: string }>();
    for (const e of snap.entries) {
      if (e.type !== 'out') continue;
      const info = getEntryDisplayLabel(e, labelsMap);
      const prev = outTotals.get(info.id);
      if (prev) {
        prev.total = roundMoney(prev.total + e.amount);
        prev.count += 1;
      } else {
        outTotals.set(info.id, {
          total: roundMoney(e.amount),
          count: 1,
          name: info.name,
          color: info.color,
        });
      }
    }

    const list: Array<{ id: string; name: string; color: string; total: number; count: number }> = [];
    const seen = new Set<string>();

    for (const lbl of activeLabels) {
      const stats = outTotals.get(lbl.id);
      list.push({
        id: lbl.id,
        name: lbl.name,
        color: lbl.color,
        total: stats?.total ?? 0,
        count: stats?.count ?? 0,
      });
      seen.add(lbl.id);
    }

    // Add any archived/deleted/uncategorized labels that appear in today's out entries
    for (const [id, stats] of outTotals.entries()) {
      if (seen.has(id)) continue;
      list.push({
        id,
        name: id === UNCATEGORIZED_LABEL_ID ? UNCATEGORIZED_LABEL_NAME : stats.name,
        color: id === UNCATEGORIZED_LABEL_ID ? UNCATEGORIZED_COLOR : stats.color,
        total: stats.total,
        count: stats.count,
      });
    }

    return list;
  }, [activeLabels, labelsMap, snap.entries]);

  const highlightedChip = useMemo(
    () => labelChips.find((c) => c.id === highlightedLabelId) ?? null,
    [labelChips, highlightedLabelId]
  );

  const displayedEntries = useMemo(() => {
    if (!highlightedLabelId) return snap.entries;
    return snap.entries.filter((e) => {
      if (e.type !== 'out') return false;
      return getEntryDisplayLabel(e, labelsMap).id === highlightedLabelId;
    });
  }, [highlightedLabelId, labelsMap, snap.entries]);

  const handleToggleLabel = (id: string) => {
    setHighlightedLabelId((prev) => (prev === id ? null : id));
  };

  const totalTransfers = roundMoney(snap.transferDakhalToAccount + snap.transferAccountToDakhal);

  return (
    <div className="space-y-4 px-4 pb-36 pt-3 safe-top">
      {/* Top App Header + Date Switcher */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 shadow-sm">
            <svg viewBox="0 0 64 64" className="h-6 w-6" aria-hidden="true">
              <rect x="8" y="12" width="48" height="18" rx="5" fill="#10B981" />
              <rect x="8" y="34" width="48" height="18" rx="5" fill="#3B82F6" />
              <rect x="22" y="19" width="20" height="4" rx="2" fill="#FFFFFF" />
              <circle cx="18" cy="43" r="2.8" fill="#FFFFFF" />
              <rect x="24" y="41" width="22" height="4" rx="2" fill="#FFFFFF" />
            </svg>
          </div>
          <div>
            <h1 className="text-[17px] font-bold leading-tight tracking-tight text-slate-900">
              DailyHisaab
            </h1>
            <button
              type="button"
              onClick={() => jumpToCloseDate(selectedDate)}
              className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold"
            >
              {snap.isClosed ? (
                <span
                  className={`inline-flex items-center gap-1 ${
                    snap.hasPostCloseChange
                      ? 'text-amber-600'
                      : snap.mismatchStatus === 'matched'
                        ? 'text-emerald-600'
                        : 'text-red-600'
                  }`}
                >
                  <Lock className="h-3 w-3" />
                  {snap.hasPostCloseChange
                    ? 'Closed · Edited'
                    : snap.mismatchStatus === 'matched'
                      ? 'Closed · Matched'
                      : 'Closed · Mismatch'}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-slate-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Open Day · Offline
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Date Controls */}
        <div className="flex items-center gap-1 rounded-full bg-white p-1 shadow-card ring-1 ring-slate-200/70">
          <button
            type="button"
            onClick={() => {
              setSelectedDate(addDays(selectedDate, -1));
              setHighlightedLabelId(null);
            }}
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
              onChange={(e) => {
                if (e.target.value) {
                  setSelectedDate(e.target.value);
                  setHighlightedLabelId(null);
                }
              }}
              className="sr-only"
              aria-label="Pick date"
            />
          </label>

          <button
            type="button"
            onClick={() => {
              setSelectedDate(addDays(selectedDate, 1));
              setHighlightedLabelId(null);
            }}
            disabled={isToday}
            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 disabled:opacity-30"
            aria-label="Next day"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Jump back to Today pill when viewing another day */}
      {!isToday && (
        <div className="flex items-center justify-between rounded-xl bg-slate-900/5 px-3 py-2 text-xs">
          <span className="font-medium text-slate-600">
            Viewing <strong className="text-slate-900">{formatDisplayDate(selectedDate)}</strong>
          </span>
          <button
            type="button"
            onClick={() => {
              setSelectedDate(todayISO);
              setHighlightedLabelId(null);
            }}
            className="font-bold text-slate-900 underline underline-offset-2"
          >
            Back to Today
          </button>
        </div>
      )}

      {/* Morning Opening Confirmation Prompt (compact & non-blocking) */}
      {!snap.opening.confirmed && !snap.isClosed && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/90 px-3.5 py-3 shadow-card">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                <AlertCircle className="h-3.5 w-3.5 text-amber-600" />
                {snap.opening.sourceType === 'verified_closing'
                  ? `Carried from ${formatDisplayDate(snap.opening.sourceDate || '', { short: true })} closing`
                  : snap.opening.sourceType === 'unclosed_carry'
                    ? `Estimated from ${formatDisplayDate(snap.opening.sourceDate || '', { short: true })}`
                    : 'Set morning opening balance'}
              </p>
              <p className="mt-1 text-xs font-medium text-amber-800/90 tabular-nums">
                Dakhal: <strong>{formatPKR(snap.opening.dakhal)}</strong> · Account:{' '}
                <strong>{formatPKR(snap.opening.account)}</strong>
              </p>
            </div>
          </div>
          <div className="mt-2.5 flex gap-2">
            <button
              type="button"
              onClick={() => confirmOpening(selectedDate)}
              className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-xl bg-amber-600 px-3 text-xs font-bold text-white hover:bg-amber-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Confirm As-Is
            </button>
            <button
              type="button"
              onClick={() => openOpeningAdjustModal(selectedDate)}
              className="inline-flex h-8 flex-1 items-center justify-center rounded-xl border border-amber-300 bg-white px-3 text-xs font-bold text-amber-900 hover:bg-amber-100"
            >
              Adjust Opening
            </button>
          </div>
        </div>
      )}

      {/* === 6 Exact Live Metrics Snapshot === */}
      <section className="space-y-2.5" aria-label="Live Snapshot">
        {/* Metric 3: Combined Amount (Hero Card) */}
        <div className="rounded-[24px] bg-slate-900 p-4 text-white shadow-card">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
              <Wallet className="h-3.5 w-3.5 text-emerald-400" />
              Combined Amount
            </span>
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-300">
              Dakhal + Account
            </span>
          </div>
          <p className="mt-2 text-[32px] font-bold leading-none tracking-tight tabular-nums">
            {formatPKR(snap.combinedAmount)}
          </p>

          {/* Metrics 1 & 2: Dakhal Amount & Account Amount */}
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-white/[0.08] px-3.5 py-3 ring-1 ring-white/10">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
                <Banknote className="h-3.5 w-3.5" />
                Dakhal Amount
              </div>
              <p className="mt-1.5 text-lg font-bold tracking-tight text-white tabular-nums">
                {formatPKR(snap.expectedDakhal)}
              </p>
              <p className="mt-0.5 text-[10.5px] text-slate-400 tabular-nums">
                Open: {formatPKR(snap.opening.dakhal)}
              </p>
            </div>

            <div className="rounded-2xl bg-white/[0.08] px-3.5 py-3 ring-1 ring-white/10">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-300">
                <Smartphone className="h-3.5 w-3.5" />
                Account Amount
              </div>
              <p className="mt-1.5 text-lg font-bold tracking-tight text-white tabular-nums">
                {formatPKR(snap.expectedAccount)}
              </p>
              <p className="mt-0.5 text-[10.5px] text-slate-400 tabular-nums">
                Open: {formatPKR(snap.opening.account)}
              </p>
            </div>
          </div>
        </div>

        {/* Metric 4: Total Went Out Today */}
        <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-red-100 bg-white px-4 py-3.5 shadow-card">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <ArrowUpRight className="h-5 w-5 stroke-[2.3]" />
            </div>
            <div className="min-w-0">
              <p className="whitespace-nowrap text-xs font-semibold text-slate-500">
                Total Went Out {isToday ? 'Today' : 'Day'}
              </p>
              <p className="mt-0.5 flex flex-wrap gap-x-1.5 text-[11px] text-slate-400 tabular-nums">
                <span className="whitespace-nowrap">D: {formatPKR(snap.dakhalOut)}</span>
                <span className="whitespace-nowrap">· A: {formatPKR(snap.accountOut)}</span>
              </p>
            </div>
          </div>
          <p className="shrink-0 whitespace-nowrap text-lg font-bold text-red-600 tabular-nums">
            {formatPKR(snap.totalWentOut)}
          </p>
        </div>

        {/* Metrics 5 & 6: Dakhal Got Today & Account Got Today */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl border border-emerald-100 bg-white px-3.5 py-3 shadow-card">
            <div className="flex items-center gap-1 whitespace-nowrap text-[11px] font-semibold text-emerald-700">
              <ArrowDownLeft className="h-3.5 w-3.5 shrink-0 stroke-[2.4]" />
              <span>Dakhal Got {isToday ? 'Today' : 'Day'}</span>
            </div>
            <p className="mt-1.5 whitespace-nowrap text-lg font-bold text-emerald-600 tabular-nums">
              {formatPKR(snap.dakhalGotToday)}
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-100 bg-white px-3.5 py-3 shadow-card">
            <div className="flex items-center gap-1 whitespace-nowrap text-[11px] font-semibold text-emerald-700">
              <ArrowDownLeft className="h-3.5 w-3.5 shrink-0 stroke-[2.4]" />
              <span>Account Got {isToday ? 'Today' : 'Day'}</span>
            </div>
            <p className="mt-1.5 whitespace-nowrap text-lg font-bold text-emerald-600 tabular-nums">
              {formatPKR(snap.accountGotToday)}
            </p>
          </div>
        </div>

        {/* Subtle internal transfer pill if any transfer happened */}
        {totalTransfers > 0 && (
          <div className="flex items-center justify-between rounded-xl bg-blue-50/80 px-3.5 py-2 text-xs text-blue-700 ring-1 ring-blue-100">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Internal Transfers
            </span>
            <span className="font-bold tabular-nums">
              {snap.transferDakhalToAccount > 0 ? `D→A ${formatPKR(snap.transferDakhalToAccount)}` : ''}
              {snap.transferDakhalToAccount > 0 && snap.transferAccountToDakhal > 0 ? ' · ' : ''}
              {snap.transferAccountToDakhal > 0 ? `A→D ${formatPKR(snap.transferAccountToDakhal)}` : ''}
            </span>
          </div>
        )}
      </section>

      {/* === Prominent Label Highlight Strip === */}
      <section className="space-y-2.5" aria-label="Label Highlight">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Label Highlight
          </h2>
          <button
            type="button"
            onClick={openSettingsLabels}
            className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
          >
            <Settings2 className="h-3 w-3" />
            Manage
          </button>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {labelChips.map((chip) => {
            const active = highlightedLabelId === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => handleToggleLabel(chip.id)}
                className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 text-[13px] font-semibold transition-all active:scale-95"
                style={
                  active
                    ? {
                        backgroundColor: chip.color,
                        borderColor: chip.color,
                        color: '#FFFFFF',
                        boxShadow: `0 4px 12px ${hexToRgba(chip.color, 0.35)}`,
                      }
                    : {
                        backgroundColor: '#FFFFFF',
                        borderColor: chip.total > 0 ? hexToRgba(chip.color, 0.35) : '#E2E8F0',
                        color: chip.total > 0 ? '#0F172A' : '#64748B',
                      }
                }
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: active ? '#FFFFFF' : chip.color }}
                />
                <span>{chip.name}</span>
                {chip.total > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10.5px] font-bold tabular-nums ${
                      active ? 'bg-white/25 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {formatPKR(chip.total)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Highlighted label total callout */}
        {highlightedChip && (
          <div
            className="flex items-center justify-between rounded-2xl px-4 py-3.5 text-white shadow-card animate-pop-in"
            style={{ backgroundColor: highlightedChip.color }}
          >
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-white/80">
                Total Gone · {highlightedChip.name}
              </p>
              <p className="mt-0.5 text-2xl font-bold tabular-nums">
                {formatPKR(highlightedChip.total)}
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-white/85">
                {highlightedChip.count} {highlightedChip.count === 1 ? 'entry' : 'entries'}
                {snap.totalWentOut > 0
                  ? ` · ${Math.round((highlightedChip.total / snap.totalWentOut) * 100)}% of outflow`
                  : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setHighlightedLabelId(null)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-white hover:bg-white/30"
              aria-label="Clear label highlight"
            >
              <X className="h-[18px] w-[18px]" />
            </button>
          </div>
        )}
      </section>

      {/* === Entries List === */}
      <section className="space-y-2.5" aria-label="Entries">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {highlightedChip
              ? `${highlightedChip.name} Entries (${displayedEntries.length})`
              : `${isToday ? "Today's" : formatDisplayDate(selectedDate, { short: true })} Entries (${displayedEntries.length})`}
          </h2>
          {!highlightedChip && snap.entries.length > 0 && (
            <button
              type="button"
              onClick={() => jumpToCloseDate(selectedDate)}
              className="text-[11.5px] font-semibold text-slate-600 hover:text-slate-900"
            >
              {snap.isClosed ? 'View Closing →' : 'Close Day →'}
            </button>
          )}
        </div>

        {displayedEntries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-5 py-8 text-center">
            <p className="text-sm font-semibold text-slate-700">
              {highlightedChip
                ? `No "${highlightedChip.name}" outflows recorded`
                : `No entries yet for ${formatDisplayDate(selectedDate, { short: true })}`}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {highlightedChip
                ? 'Tap the label again to view all entries.'
                : 'Tap a quick action below or use + Add Entry.'}
            </p>
            {!highlightedChip && (
              <div className="mt-4 flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => openNewEntryModal('in', selectedDate)}
                  className="inline-flex h-9 items-center gap-1 rounded-xl bg-emerald-50 px-3.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100"
                >
                  <ArrowDownLeft className="h-3.5 w-3.5" />
                  Money In
                </button>
                <button
                  type="button"
                  onClick={() => openNewEntryModal('out', selectedDate)}
                  className="inline-flex h-9 items-center gap-1 rounded-xl bg-red-50 px-3.5 text-xs font-bold text-red-700 ring-1 ring-red-200 hover:bg-red-100"
                >
                  <ArrowUpRight className="h-3.5 w-3.5" />
                  Money Out
                </button>
                <button
                  type="button"
                  onClick={() => openNewEntryModal('transfer', selectedDate)}
                  className="inline-flex h-9 items-center gap-1 rounded-xl bg-blue-50 px-3.5 text-xs font-bold text-blue-700 ring-1 ring-blue-200 hover:bg-blue-100"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  Transfer
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {displayedEntries.map((entry) => (
              <EntryRow
                key={entry.id}
                entry={entry}
                labelsMap={labelsMap}
                onSelect={openEditEntryModal}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
