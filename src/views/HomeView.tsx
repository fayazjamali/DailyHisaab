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
  MessageCircle,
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
import { getLabelDisplayByLang } from '../utils/i18n';

export const HomeView: React.FC = () => {
  const {
    language,
    setLanguage,
    t,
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
    openDayReport,
  } = useHisaab();

  const [highlightedLabelId, setHighlightedLabelId] = useState<string | null>(null);

  const todayISO = getTodayISO();
  const isToday = selectedDate === todayISO;
  const snap = getDaySnapshot(selectedDate);

  const labelChips = useMemo(() => {
    const statsMap = new Map<
      string,
      { total: number; count: number; name: string; urduName?: string; color: string; direction: 'in' | 'out' | 'both' }
    >();
    for (const e of snap.entries) {
      if (e.type === 'transfer') continue;
      if (e.type === 'in' && !e.labelId && !e.labelSnapshot) continue;
      const info = getEntryDisplayLabel(e, labelsMap);
      const prev = statsMap.get(info.id);
      if (prev) {
        prev.total = roundMoney(prev.total + e.amount);
        prev.count += 1;
        if (prev.direction !== e.type) prev.direction = 'both';
      } else {
        statsMap.set(info.id, {
          total: roundMoney(e.amount),
          count: 1,
          name: info.name,
          urduName: info.urduName,
          color: info.color,
          direction: e.type,
        });
      }
    }

    const list: Array<{
      id: string;
      label: string;
      color: string;
      total: number;
      count: number;
      direction: 'in' | 'out' | 'both';
    }> = [];
    const seen = new Set<string>();

    for (const lbl of activeLabels) {
      const stats = statsMap.get(lbl.id);
      list.push({
        id: lbl.id,
        label: getLabelDisplayByLang(lbl.name, lbl.urduName, language),
        color: lbl.color,
        total: stats?.total ?? 0,
        count: stats?.count ?? 0,
        direction: stats?.direction ?? lbl.kind ?? 'out',
      });
      seen.add(lbl.id);
    }

    for (const [id, stats] of statsMap.entries()) {
      if (seen.has(id)) continue;
      list.push({
        id,
        label:
          id === UNCATEGORIZED_LABEL_ID
            ? language === 'ur_roman'
              ? 'Bina Label'
              : UNCATEGORIZED_LABEL_NAME
            : getLabelDisplayByLang(stats.name, stats.urduName, language),
        color: id === UNCATEGORIZED_LABEL_ID ? UNCATEGORIZED_COLOR : stats.color,
        total: stats.total,
        count: stats.count,
        direction: stats.direction,
      });
    }

    return list;
  }, [activeLabels, labelsMap, language, snap.entries]);

  const highlightedChip = useMemo(
    () => labelChips.find((c) => c.id === highlightedLabelId) ?? null,
    [labelChips, highlightedLabelId]
  );

  const displayedEntries = useMemo(() => {
    if (!highlightedLabelId) return snap.entries;
    return snap.entries.filter((e) => {
      if (e.type === 'transfer') return false;
      if (e.type === 'in' && !e.labelId && !e.labelSnapshot) return false;
      return getEntryDisplayLabel(e, labelsMap).id === highlightedLabelId;
    });
  }, [highlightedLabelId, labelsMap, snap.entries]);

  const totalTransfers = roundMoney(snap.transferDakhalToAccount + snap.transferAccountToDakhal);

  return (
    <div className="space-y-3.5 px-4 pb-28 pt-3 safe-top">
      {/* Clean Top Bar: Brand + Language Toggle + Date Switcher */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-900 shadow-sm">
            <svg viewBox="0 0 64 64" className="h-5 w-5" aria-hidden="true">
              <rect x="8" y="12" width="48" height="18" rx="5" fill="#10B981" />
              <rect x="8" y="34" width="48" height="18" rx="5" fill="#3B82F6" />
              <rect x="22" y="19" width="20" height="4" rx="2" fill="#FFFFFF" />
              <circle cx="18" cy="43" r="2.8" fill="#FFFFFF" />
              <rect x="24" y="41" width="22" height="4" rx="2" fill="#FFFFFF" />
            </svg>
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-[16px] font-bold leading-tight text-slate-900">
              {t.appName}
            </h1>
            <button
              type="button"
              onClick={() => setLanguage(language === 'en' ? 'ur_roman' : 'en')}
              className="mt-0.5 inline-flex items-center gap-1 text-[10.5px] font-bold text-emerald-700 hover:text-emerald-800"
            >
              <span>{language === 'en' ? 'EN · Roman Urdu' : 'Roman Urdu · EN'}</span>
            </button>
          </div>
        </div>

        {/* Date Switcher Pill */}
        <div className="flex shrink-0 items-center gap-0.5 rounded-full bg-white p-1 surface-card ring-1 ring-slate-200/70">
          <button
            type="button"
            onClick={() => {
              setSelectedDate(addDays(selectedDate, -1));
              setHighlightedLabelId(null);
            }}
            className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100"
            aria-label="Previous day"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <label className="relative flex cursor-pointer items-center gap-1 px-1 text-[11.5px] font-bold text-slate-800 whitespace-nowrap">
            <Calendar className="h-3 w-3 text-slate-400" />
            <span>
              {isToday
                ? t.today
                : selectedDate === addDays(todayISO, -1)
                  ? t.yesterday
                  : formatDisplayDate(selectedDate, { short: true, relative: false })}
            </span>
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
              aria-label={t.date}
            />
          </label>

          <button
            type="button"
            onClick={() => {
              setSelectedDate(addDays(selectedDate, 1));
              setHighlightedLabelId(null);
            }}
            disabled={isToday}
            className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 disabled:opacity-30"
            aria-label="Next day"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Back to Today banner if browsing past day */}
      {!isToday && (
        <div className="flex items-center justify-between rounded-xl bg-slate-900/5 px-3 py-1.5 text-xs">
          <span className="font-medium text-slate-600">
            {formatDisplayDate(selectedDate)}
          </span>
          <button
            type="button"
            onClick={() => {
              setSelectedDate(todayISO);
              setHighlightedLabelId(null);
            }}
            className="font-bold text-slate-900 underline underline-offset-2"
          >
            {t.backToToday}
          </button>
        </div>
      )}

      {/* === Hero Balance Card (Spatial Elevated) === */}
      <section className="rounded-[24px] surface-hero p-4 text-white">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
            <Wallet className="h-3.5 w-3.5 text-emerald-400" />
            {t.totalBalance}
          </span>
          <button
            type="button"
            onClick={() => jumpToCloseDate(selectedDate)}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold transition-colors ${
              snap.isClosed
                ? snap.hasPostCloseChange
                  ? 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-300/40'
                  : snap.mismatchStatus === 'matched'
                    ? 'bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-300/40'
                    : 'bg-red-400/20 text-red-200 ring-1 ring-red-300/40'
                : 'bg-white/10 text-slate-200 hover:bg-white/15'
            }`}
          >
            {snap.isClosed ? <Lock className="h-2.5 w-2.5" /> : <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />}
            {snap.isClosed
              ? snap.hasPostCloseChange
                ? t.dayClosedEdited
                : snap.mismatchStatus === 'matched'
                  ? t.dayClosedMatched
                  : t.dayClosedMismatch
              : t.dayOpenStatus}
          </button>
        </div>

        <p className="mt-1.5 text-[32px] font-bold leading-none tracking-tight tabular-nums">
          {formatPKR(snap.combinedAmount)}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-white/[0.08] px-3 py-2.5 ring-1 ring-white/10">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
              <Banknote className="h-3.5 w-3.5" />
              {t.dakhalAmount}
            </div>
            <p className="mt-1 text-lg font-bold tracking-tight text-white tabular-nums whitespace-nowrap">
              {formatPKR(snap.expectedDakhal)}
            </p>
            <p className="text-[10px] text-slate-300/80 tabular-nums">
              {t.openingBalance}: {formatPKR(snap.opening.dakhal)}
            </p>
          </div>

          <div className="rounded-2xl bg-white/[0.08] px-3 py-2.5 ring-1 ring-white/10">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-300">
              <Smartphone className="h-3.5 w-3.5" />
              {t.accountAmount}
            </div>
            <p className="mt-1 text-lg font-bold tracking-tight text-white tabular-nums whitespace-nowrap">
              {formatPKR(snap.expectedAccount)}
            </p>
            <p className="text-[10px] text-slate-300/80 tabular-nums">
              {t.openingBalance}: {formatPKR(snap.opening.account)}
            </p>
          </div>
        </div>
      </section>

      {/* === 4 One-Tap Clear Action Buttons === */}
      <section className="grid grid-cols-4 gap-2" aria-label="Quick Actions">
        <button
          type="button"
          onClick={() => openNewEntryModal('in', selectedDate)}
          className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-emerald-600 px-1 py-2.5 text-white shadow-sm transition-transform active:scale-95 hover:bg-emerald-700"
        >
          <ArrowDownLeft className="h-5 w-5 stroke-[2.4]" />
          <span className="text-[11px] font-bold leading-tight whitespace-nowrap">{t.moneyIn}</span>
        </button>

        <button
          type="button"
          onClick={() => openNewEntryModal('out', selectedDate)}
          className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-red-600 px-1 py-2.5 text-white shadow-sm transition-transform active:scale-95 hover:bg-red-700"
        >
          <ArrowUpRight className="h-5 w-5 stroke-[2.4]" />
          <span className="text-[11px] font-bold leading-tight whitespace-nowrap">{t.moneyOut}</span>
        </button>

        <button
          type="button"
          onClick={() => openNewEntryModal('transfer', selectedDate)}
          className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-blue-600 px-1 py-2.5 text-white shadow-sm transition-transform active:scale-95 hover:bg-blue-700"
        >
          <ArrowLeftRight className="h-5 w-5 stroke-[2.3]" />
          <span className="text-[11px] font-bold leading-tight whitespace-nowrap">{t.transfer}</span>
        </button>

        <button
          type="button"
          onClick={() => openDayReport(selectedDate)}
          className="flex flex-col items-center justify-center gap-1 rounded-2xl border border-emerald-200 bg-emerald-50 px-1 py-2.5 text-emerald-800 shadow-sm transition-transform active:scale-95 hover:bg-emerald-100"
        >
          <MessageCircle className="h-5 w-5 stroke-[2.3]" />
          <span className="text-[11px] font-bold leading-tight whitespace-nowrap">{t.whatsappReport}</span>
        </button>
      </section>

      {/* === Morning Opening Confirmation Banner === */}
      {!snap.opening.confirmed && !snap.isClosed && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 surface-card">
          <div className="space-y-2">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[11.5px] font-bold text-amber-900">
                <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>
                  {snap.opening.sourceType === 'initial'
                    ? t.confirmOpeningInitial
                    : t.confirmOpeningTitle}
                </span>
              </p>
              <p className="mt-0.5 flex flex-wrap gap-x-2 text-[11px] font-medium text-amber-800 tabular-nums">
                <span className="whitespace-nowrap">
                  {t.dakhal}: <strong>{formatPKR(snap.opening.dakhal)}</strong>
                </span>
                <span className="whitespace-nowrap">
                  {t.account}: <strong>{formatPKR(snap.opening.account)}</strong>
                </span>
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => confirmOpening(selectedDate)}
                className="inline-flex h-8 items-center justify-center gap-1 rounded-xl bg-amber-600 px-2.5 text-[11.5px] font-bold text-white"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {t.confirmAsIs}
              </button>
              <button
                type="button"
                onClick={() => openOpeningAdjustModal(selectedDate)}
                className="inline-flex h-8 items-center justify-center rounded-xl border border-amber-300 bg-white px-2.5 text-[11.5px] font-bold text-amber-900"
              >
                {t.adjustOpening}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === Exact Daily Flow Stats (Got Dakhal, Got Account, Total Out) === */}
      <section className="grid grid-cols-3 gap-2" aria-label="Today Summary">
        <div className="rounded-2xl surface-card px-2.5 py-2.5 ring-1 ring-emerald-100">
          <p className="text-[10px] font-semibold text-emerald-700 leading-tight">
            {isToday ? t.dakhalGotToday : t.dakhalGotDay}
          </p>
          <p className="mt-1 whitespace-nowrap text-[14px] font-bold text-emerald-600 tabular-nums">
            {formatPKR(snap.dakhalGotToday)}
          </p>
        </div>

        <div className="rounded-2xl surface-card px-2.5 py-2.5 ring-1 ring-emerald-100">
          <p className="text-[10px] font-semibold text-emerald-700 leading-tight">
            {isToday ? t.accountGotToday : t.accountGotDay}
          </p>
          <p className="mt-1 whitespace-nowrap text-[14px] font-bold text-emerald-600 tabular-nums">
            {formatPKR(snap.accountGotToday)}
          </p>
        </div>

        <div className="rounded-2xl surface-card px-2.5 py-2.5 ring-1 ring-red-100">
          <p className="text-[10px] font-semibold text-red-700 leading-tight">
            {isToday ? t.wentOutToday : t.wentOutDay}
          </p>
          <p className="mt-1 whitespace-nowrap text-[14px] font-bold text-red-600 tabular-nums">
            {formatPKR(snap.totalWentOut)}
          </p>
        </div>
      </section>

      {totalTransfers > 0 && (
        <div className="flex items-center justify-between rounded-xl bg-blue-50/80 px-3 py-1.5 text-[11px] text-blue-700 ring-1 ring-blue-100">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <ArrowLeftRight className="h-3.5 w-3.5" />
            {t.internalTransfers}
          </span>
          <span className="font-bold tabular-nums">
            {snap.transferDakhalToAccount > 0 ? `D→A ${formatPKR(snap.transferDakhalToAccount)}` : ''}
            {snap.transferDakhalToAccount > 0 && snap.transferAccountToDakhal > 0 ? ' · ' : ''}
            {snap.transferAccountToDakhal > 0 ? `A→D ${formatPKR(snap.transferAccountToDakhal)}` : ''}
          </span>
        </div>
      )}

      {/* === Labels & Spending Highlight Strip === */}
      <section className="space-y-2" aria-label="Labels">
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            {t.labelsTitle}
          </h2>
          <button
            type="button"
            onClick={openSettingsLabels}
            className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
          >
            <Settings2 className="h-3 w-3" />
            {t.manage}
          </button>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {labelChips.map((chip) => {
            const active = highlightedLabelId === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setHighlightedLabelId((prev) => (prev === chip.id ? null : chip.id))}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-semibold transition-all active:scale-95"
                style={
                  active
                    ? {
                        backgroundColor: chip.color,
                        borderColor: chip.color,
                        color: '#FFFFFF',
                        boxShadow: `0 4px 12px ${hexToRgba(chip.color, 0.3)}`,
                      }
                    : {
                        backgroundColor: '#FFFFFF',
                        borderColor: chip.total > 0 ? hexToRgba(chip.color, 0.38) : '#E2E8F0',
                        color: chip.total > 0 ? '#0F172A' : '#64748B',
                      }
                }
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: active ? '#FFFFFF' : chip.color }}
                />
                <span className="whitespace-nowrap">{chip.label}</span>
                {chip.total > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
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

        {highlightedChip && (
          <div
            className="flex items-center justify-between rounded-2xl px-4 py-3 text-white shadow-sm animate-pop-in"
            style={{ backgroundColor: highlightedChip.color }}
          >
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-white/80">
                {highlightedChip.direction === 'in'
                  ? language === 'ur_roman'
                    ? 'Kul Aaya'
                    : 'Total Received'
                  : t.totalGone}{' '}
                · {highlightedChip.label}
              </p>
              <p className="mt-0.5 text-2xl font-bold tabular-nums">
                {formatPKR(highlightedChip.total)}
              </p>
              <p className="text-[11px] font-medium text-white/85">
                {highlightedChip.count} {highlightedChip.count === 1 ? 'entry' : t.entriesLabel}
                {highlightedChip.direction === 'out' && snap.totalWentOut > 0
                  ? ` · ${Math.round((highlightedChip.total / snap.totalWentOut) * 100)}% ${t.ofOutflow}`
                  : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setHighlightedLabelId(null)}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-white hover:bg-white/30"
              aria-label={t.clear}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </section>

      {/* === Entries List === */}
      <section className="space-y-2" aria-label="Entries">
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            {highlightedChip
              ? `${highlightedChip.label} (${displayedEntries.length})`
              : `${isToday ? t.todayEntries : t.dayEntries} (${displayedEntries.length})`}
          </h2>
          {!highlightedChip && snap.entries.length > 0 && (
            <button
              type="button"
              onClick={() => jumpToCloseDate(selectedDate)}
              className="text-[11.5px] font-bold text-slate-600 hover:text-slate-900"
            >
              {snap.isClosed ? t.viewClosingLink : t.closeDayLink}
            </button>
          )}
        </div>

        {displayedEntries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-5 py-7 text-center">
            <p className="text-sm font-bold text-slate-700">
              {highlightedChip ? t.noLabelEntries : t.noEntriesYet}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {highlightedChip ? t.tapAgainToClear : t.noEntriesHint}
            </p>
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
