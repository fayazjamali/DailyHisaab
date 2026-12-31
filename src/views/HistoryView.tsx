import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Download,
  Lock,
  MessageCircle,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { DatePreset, HistoryDateMode, WalletFilter } from '../types';
import { useHisaab } from '../context/HisaabContext';
import { EntryRow } from '../components/EntryRow';
import { computeRangeSummary, roundMoney } from '../utils/calculations';
import {
  formatDisplayDate,
  formatMonthLabel,
  formatPKR,
  formatSignedPKR,
  getPresetRange,
  getTodayISO,
  hexToRgba,
} from '../utils/format';
import { getLabelDisplayByLang } from '../utils/i18n';

export const HistoryView: React.FC = () => {
  const {
    language,
    t,
    entries,
    dailyRecords,
    activeLabels,
    labelsMap,
    openEditEntryModal,
    jumpToHomeDate,
    jumpToCloseDate,
    exportTransactionsCsv,
    openRangeReport,
  } = useHisaab();

  const todayISO = getTodayISO();
  const [dateMode, setDateMode] = useState<HistoryDateMode>('preset');
  const [preset, setPreset] = useState<DatePreset>('this_month');
  const [singleDate, setSingleDate] = useState<string>(todayISO);
  const [rangeStart, setRangeStart] = useState<string>(todayISO);
  const [rangeEnd, setRangeEnd] = useState<string>(todayISO);

  const [walletFilter, setWalletFilter] = useState<WalletFilter>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'in' | 'out'>('all');
  const [selectedLabelIds, setSelectedLabelIds] = useState<string[]>([]);
  const [subView, setSubView] = useState<'summary' | 'entries'>('summary');
  const [onlyMismatches, setOnlyMismatches] = useState(false);
  const [drillMonth, setDrillMonth] = useState<string | null>(null);

  const presets: Array<{ id: DatePreset; label: string }> = [
    { id: 'today', label: t.today },
    { id: 'yesterday', label: t.yesterday },
    { id: 'this_week', label: t.thisWeek },
    { id: 'this_month', label: t.thisMonth },
    { id: 'this_year', label: t.thisYear },
    { id: 'all_time', label: t.allTime },
  ];

  const allDates = useMemo(() => {
    const s = new Set<string>();
    for (const e of entries) s.add(e.date);
    for (const d of Object.keys(dailyRecords)) s.add(d);
    return Array.from(s).sort();
  }, [entries, dailyRecords]);

  const effectiveRange = useMemo(() => {
    if (dateMode === 'single') return { start: singleDate, end: singleDate };
    if (dateMode === 'range') {
      return rangeStart <= rangeEnd
        ? { start: rangeStart, end: rangeEnd }
        : { start: rangeEnd, end: rangeStart };
    }
    return getPresetRange(preset, allDates);
  }, [allDates, dateMode, preset, rangeEnd, rangeStart, singleDate]);

  const summary = useMemo(
    () =>
      computeRangeSummary(
        effectiveRange.start,
        effectiveRange.end,
        entries,
        dailyRecords,
        walletFilter,
        selectedLabelIds,
        labelsMap
      ),
    [dailyRecords, effectiveRange.end, effectiveRange.start, entries, labelsMap, selectedLabelIds, walletFilter]
  );

  const filteredEntries = useMemo(
    () => (typeFilter === 'all' ? summary.entries : summary.entries.filter((e) => e.type === typeFilter)),
    [summary.entries, typeFilter]
  );

  const filterLabelOptions = useMemo(() => {
    const map = new Map<string, { id: string; label: string; color: string; total: number }>();
    for (const lbl of activeLabels) {
      map.set(lbl.id, {
        id: lbl.id,
        label: getLabelDisplayByLang(lbl.name, lbl.urduName, language),
        color: lbl.color,
        total: 0,
      });
    }
    for (const item of [...summary.labelBreakdown, ...summary.inLabelBreakdown]) {
      const existing = map.get(item.id);
      if (existing) existing.total = roundMoney(existing.total + item.total);
      else
        map.set(item.id, {
          id: item.id,
          label: getLabelDisplayByLang(item.name, item.urduName, language),
          color: item.color,
          total: item.total,
        });
    }
    return Array.from(map.values());
  }, [activeLabels, language, summary.inLabelBreakdown, summary.labelBreakdown]);

  const toggleLabel = (id: string) => {
    setSelectedLabelIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const useMonthlyGrouping =
    !onlyMismatches &&
    !drillMonth &&
    (preset === 'this_year' || preset === 'all_time') &&
    dateMode === 'preset' &&
    summary.dailySnapshots.length > 14;

  const monthlyGroups = useMemo(() => {
    if (!useMonthlyGrouping) return [];
    const grouped = new Map<
      string,
      { month: string; days: number; totalIn: number; totalOut: number; mismatches: number }
    >();
    for (const day of summary.dailySnapshots) {
      const m = day.date.slice(0, 7);
      const prev = grouped.get(m) ?? { month: m, days: 0, totalIn: 0, totalOut: 0, mismatches: 0 };
      prev.days += 1;
      prev.totalIn = roundMoney(
        prev.totalIn +
          (walletFilter === 'dakhal'
            ? day.dakhalIn
            : walletFilter === 'account'
              ? day.accountIn
              : day.dakhalIn + day.accountIn)
      );
      prev.totalOut = roundMoney(
        prev.totalOut +
          (walletFilter === 'dakhal'
            ? day.dakhalOut
            : walletFilter === 'account'
              ? day.accountOut
              : day.totalWentOut)
      );
      if (day.isClosed && day.mismatchStatus !== 'matched' && day.mismatchStatus !== 'open') {
        prev.mismatches += 1;
      }
      grouped.set(m, prev);
    }
    return Array.from(grouped.values()).sort((a, b) => (a.month < b.month ? 1 : -1));
  }, [summary.dailySnapshots, useMonthlyGrouping, walletFilter]);

  const visibleDays = useMemo(() => {
    let list = summary.dailySnapshots;
    if (drillMonth) list = list.filter((d) => d.date.startsWith(drillMonth));
    if (onlyMismatches) {
      list = list.filter((d) => d.isClosed && d.mismatchStatus !== 'matched' && d.mismatchStatus !== 'open');
    }
    return list;
  }, [drillMonth, onlyMismatches, summary.dailySnapshots]);

  const activeRangeLabel =
    effectiveRange.start === effectiveRange.end
      ? formatDisplayDate(effectiveRange.start)
      : `${formatDisplayDate(effectiveRange.start, { short: true })} – ${formatDisplayDate(effectiveRange.end, { short: true })}`;

  const mismatchCount = summary.mismatchDates.length;

  return (
    <div className="space-y-3.5 px-4 pb-28 pt-3 safe-top">
      {/* Header */}
      <header className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{t.historyTitle}</h1>
          <p className="truncate text-xs font-medium text-slate-500">{activeRangeLabel}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => openRangeReport(effectiveRange.start, effectiveRange.end, walletFilter)}
            className="inline-flex h-9 items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
            title={t.sendReport}
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>{t.whatsappReport}</span>
          </button>
          <button
            type="button"
            onClick={() => exportTransactionsCsv(summary.entries, `${effectiveRange.start}-to-${effectiveRange.end}`)}
            disabled={summary.entries.length === 0}
            className="inline-flex h-9 items-center gap-1 rounded-xl bg-white px-2.5 text-xs font-bold text-slate-700 surface-card ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
        </div>
      </header>

      {/* Date & Wallet Filter Card */}
      <div className="space-y-2.5 rounded-2xl surface-card p-3 ring-1 ring-slate-100">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
          {(
            [
              { id: 'preset' as const, label: t.quick },
              { id: 'single' as const, label: t.exactDay },
              { id: 'range' as const, label: t.customRange },
            ]
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => {
                setDateMode(mode.id);
                setDrillMonth(null);
                setOnlyMismatches(false);
              }}
              className={`h-8 rounded-lg text-xs font-bold transition-all ${
                dateMode === mode.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        {dateMode === 'preset' && (
          <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPreset(p.id);
                  setDrillMonth(null);
                  setOnlyMismatches(false);
                }}
                className={`h-8 shrink-0 rounded-full px-3 text-xs font-semibold transition-colors ${
                  preset === p.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}

        {dateMode === 'single' && (
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-slate-400" />
            <input
              type="date"
              value={singleDate}
              onChange={(e) => e.target.value && setSingleDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
            />
          </div>
        )}

        {dateMode === 'range' && (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {t.startDate}
              </label>
              <input
                type="date"
                value={rangeStart}
                onChange={(e) => e.target.value && setRangeStart(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {t.endDate}
              </label>
              <input
                type="date"
                value={rangeEnd}
                onChange={(e) => e.target.value && setRangeEnd(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        )}

        <div className="space-y-2 border-t border-slate-100 pt-2">
          <div className="flex items-center gap-1.5">
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            {(
              [
                { id: 'all' as const, label: t.allWallets },
                { id: 'dakhal' as const, label: t.dakhalOnly },
                { id: 'account' as const, label: t.accountOnly },
              ]
            ).map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => setWalletFilter(w.id)}
                className={`h-7 flex-1 rounded-lg text-[11.5px] font-bold transition-colors ${
                  walletFilter === w.id
                    ? 'bg-[#141518] text-[#CEF560]'
                    : 'bg-[#F5F6F8] text-slate-600 hover:bg-slate-200'
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                {
                  id: 'all' as const,
                  label: t.all,
                  activeCls: 'bg-[#141518] text-white',
                },
                {
                  id: 'in' as const,
                  label: language === 'ur_roman' ? 'Paisa Aaya' : 'Money Came',
                  activeCls: 'bg-emerald-600 text-white',
                },
                {
                  id: 'out' as const,
                  label: language === 'ur_roman' ? 'Paisa Gaya' : 'Money Gone',
                  activeCls: 'bg-rose-600 text-white',
                },
              ]
            ).map((tf) => (
              <button
                key={tf.id}
                type="button"
                onClick={() => {
                  setTypeFilter(tf.id);
                  if (tf.id !== 'all') setSubView('entries');
                }}
                className={`h-7 rounded-lg text-[11px] font-bold transition-colors ${
                  typeFilter === tf.id
                    ? tf.activeCls
                    : 'bg-[#F5F6F8] text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Label Filter Strip */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            {t.filterByLabel}
          </span>
          {selectedLabelIds.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedLabelIds([])}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600"
            >
              <X className="h-3 w-3" />
              {t.clear} ({selectedLabelIds.length})
            </button>
          )}
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {filterLabelOptions.map((lbl) => {
            const active = selectedLabelIds.includes(lbl.id);
            return (
              <button
                key={lbl.id}
                type="button"
                onClick={() => toggleLabel(lbl.id)}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-all"
                style={
                  active
                    ? { backgroundColor: lbl.color, borderColor: lbl.color, color: '#FFFFFF' }
                    : {
                        backgroundColor: '#FFFFFF',
                        borderColor: lbl.total > 0 ? hexToRgba(lbl.color, 0.35) : '#E2E8F0',
                        color: lbl.total > 0 ? '#0F172A' : '#64748B',
                      }
                }
              >
                {active ? (
                  <Check className="h-3 w-3 stroke-[2.8]" />
                ) : (
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: lbl.color }} />
                )}
                <span className="whitespace-nowrap">{lbl.label}</span>
                {lbl.total > 0 && (
                  <span
                    className={`text-[10px] font-bold tabular-nums ${
                      active ? 'text-white/90' : 'text-slate-400'
                    }`}
                  >
                    {formatPKR(lbl.total)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Range Summary Card */}
      <section className="rounded-[24px] surface-hero p-4 text-white">
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-white/[0.08] p-3 ring-1 ring-white/10">
            <p className="flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
              <ArrowDownLeft className="h-3.5 w-3.5" />
              {t.totalMoneyIn}
            </p>
            <p className="mt-1 whitespace-nowrap text-xl font-bold tabular-nums">
              {formatPKR(summary.totalIn)}
            </p>
            <p className="mt-1 flex flex-wrap gap-x-1.5 text-[10.5px] text-slate-300/90 tabular-nums">
              {walletFilter === 'all' ? (
                <>
                  <span className="whitespace-nowrap">D: {formatPKR(summary.dakhalIn)}</span>
                  <span className="whitespace-nowrap">· A: {formatPKR(summary.accountIn)}</span>
                </>
              ) : walletFilter === 'dakhal' ? (
                <span className="whitespace-nowrap">{t.dakhal}: {formatPKR(summary.dakhalIn)}</span>
              ) : (
                <span className="whitespace-nowrap">{t.account}: {formatPKR(summary.accountIn)}</span>
              )}
            </p>
          </div>

          <div className="rounded-2xl bg-white/[0.08] p-3 ring-1 ring-white/10">
            <p className="flex items-center gap-1 text-[11px] font-semibold text-red-300">
              <ArrowUpRight className="h-3.5 w-3.5" />
              {t.totalMoneyOut}
            </p>
            <p className="mt-1 whitespace-nowrap text-xl font-bold tabular-nums">
              {formatPKR(summary.totalOut)}
            </p>
            <p className="mt-1 flex flex-wrap gap-x-1.5 text-[10.5px] text-slate-300/90 tabular-nums">
              {walletFilter === 'all' ? (
                <>
                  <span className="whitespace-nowrap">D: {formatPKR(summary.dakhalOut)}</span>
                  <span className="whitespace-nowrap">· A: {formatPKR(summary.accountOut)}</span>
                </>
              ) : walletFilter === 'dakhal' ? (
                <span className="whitespace-nowrap">{t.dakhal}: {formatPKR(summary.dakhalOut)}</span>
              ) : (
                <span className="whitespace-nowrap">{t.account}: {formatPKR(summary.accountOut)}</span>
              )}
            </p>
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between rounded-xl bg-white/[0.06] px-3.5 py-2 ring-1 ring-white/10">
          <span className="text-xs font-semibold text-slate-300">{t.netChange}</span>
          <span
            className={`text-base font-bold tabular-nums ${
              summary.netChange > 0
                ? 'text-emerald-400'
                : summary.netChange < 0
                  ? 'text-red-400'
                  : 'text-slate-200'
            }`}
          >
            {formatSignedPKR(summary.netChange)}
          </span>
        </div>

        {selectedLabelIds.length > 0 && (
          <div className="mt-2.5 rounded-2xl bg-white p-3 text-slate-900 animate-pop-in">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {t.labelHighlightTotal} ({selectedLabelIds.length})
              </span>
              <span className="text-[11px] font-semibold text-slate-400">
                {summary.selectedLabelCount} {summary.selectedLabelCount === 1 ? 'entry' : t.entriesLabel}
              </span>
            </div>
            <p className="mt-0.5 text-2xl font-bold text-red-600 tabular-nums">
              {formatPKR(summary.selectedLabelTotal)}
            </p>
            {selectedLabelIds.length > 1 && (
              <div className="mt-2 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
                {summary.labelBreakdown
                  .filter((b) => selectedLabelIds.includes(b.id))
                  .map((b) => (
                    <span
                      key={b.id}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums"
                      style={{ backgroundColor: hexToRgba(b.color, 0.12), color: b.color }}
                    >
                      {getLabelDisplayByLang(b.name, b.urduName, language)}: {formatPKR(b.total)}
                    </span>
                  ))}
              </div>
            )}
          </div>
        )}

        <div className="mt-2.5 flex items-center justify-between text-xs">
          {mismatchCount > 0 ? (
            <button
              type="button"
              onClick={() => {
                setSubView('summary');
                setOnlyMismatches((v) => !v);
                setDrillMonth(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-bold transition-colors ${
                onlyMismatches
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/40'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {mismatchCount} {t.mismatchDays}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-slate-300">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              {t.noMismatches}
            </span>
          )}
        </div>
      </section>

      {/* Switcher: Days vs Entries */}
      <div className="flex items-center justify-between">
        <div className="inline-flex rounded-xl bg-white p-1 surface-card ring-1 ring-slate-200/70">
          <button
            type="button"
            onClick={() => setSubView('summary')}
            className={`h-8 rounded-lg px-3.5 text-xs font-bold transition-colors ${
              subView === 'summary' ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            {t.dailyAudit} ({visibleDays.length})
          </button>
          <button
            type="button"
            onClick={() => setSubView('entries')}
            className={`h-8 rounded-lg px-3.5 text-xs font-bold transition-colors ${
              subView === 'entries' ? 'bg-[#141518] text-white' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            {t.entriesTab} ({filteredEntries.length})
          </button>
        </div>

        {drillMonth && (
          <button
            type="button"
            onClick={() => setDrillMonth(null)}
            className="text-xs font-bold text-slate-600 underline underline-offset-2"
          >
            ← {t.allMonths}
          </button>
        )}
      </div>

      {/* Breakdown / Entries */}
      {subView === 'summary' ? (
        useMonthlyGrouping ? (
          <div className="space-y-2">
            {monthlyGroups.map((m) => (
              <button
                key={m.month}
                type="button"
                onClick={() => setDrillMonth(m.month)}
                className="flex w-full items-center justify-between rounded-2xl surface-card px-4 py-3.5 text-left ring-1 ring-slate-100 hover:ring-slate-300"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">{formatMonthLabel(m.month)}</p>
                  <p className="mt-0.5 text-[11px] font-medium text-slate-400">
                    {m.days} {t.dailyAudit.toLowerCase()}
                    {m.mismatches > 0 && (
                      <span className="ml-1.5 font-semibold text-amber-600">
                        · {m.mismatches} {t.mismatch.toLowerCase()}
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right tabular-nums">
                    <p className="text-xs font-bold text-emerald-600">+{formatPKR(m.totalIn)}</p>
                    <p className="text-xs font-bold text-red-600">-{formatPKR(m.totalOut)}</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-300" />
                </div>
              </button>
            ))}
          </div>
        ) : visibleDays.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-5 py-7 text-center">
            <p className="text-sm font-bold text-slate-700">{t.noRecordsRange}</p>
            <p className="mt-1 text-xs text-slate-400">{t.noRecordsHint}</p>
          </div>
        ) : (
          <div className="space-y-2">
            {visibleDays.map((day) => {
              const dayIn =
                walletFilter === 'dakhal'
                  ? day.dakhalIn
                  : walletFilter === 'account'
                    ? day.accountIn
                    : day.dakhalIn + day.accountIn;
              const dayOut =
                walletFilter === 'dakhal'
                  ? day.dakhalOut
                  : walletFilter === 'account'
                    ? day.accountOut
                    : day.totalWentOut;

              return (
                <div key={day.date} className="rounded-2xl surface-card p-3.5 ring-1 ring-slate-100">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => jumpToHomeDate(day.date)}
                      className="flex min-w-0 items-center gap-2 text-left"
                    >
                      <span className="text-sm font-bold text-slate-900">
                        {formatDisplayDate(day.date)}
                      </span>
                      <span className="text-[11px] font-medium text-slate-400">
                        ({day.entries.length})
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => jumpToCloseDate(day.date)}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                        !day.isClosed
                          ? 'bg-slate-100 text-slate-500'
                          : day.mismatchStatus === 'matched'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {day.isClosed ? <Lock className="h-2.5 w-2.5" /> : null}
                      {!day.isClosed
                        ? t.open
                        : day.mismatchStatus === 'matched'
                          ? t.matched
                          : day.mismatchStatus === 'over'
                            ? t.over
                            : day.mismatchStatus === 'short'
                              ? t.short
                              : t.mismatch}
                    </button>
                  </div>

                  <div className="mt-2.5 grid grid-cols-3 gap-2 border-t border-slate-100 pt-2.5 tabular-nums">
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-slate-400">{t.moneyIn}</p>
                      <p className="text-xs font-bold text-emerald-600">+{formatPKR(dayIn)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-slate-400">{t.moneyOut}</p>
                      <p className="text-xs font-bold text-red-600">-{formatPKR(dayOut)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-semibold uppercase text-slate-400">{t.closingCol}</p>
                      <p className="text-xs font-bold text-slate-900">
                        {formatPKR(
                          walletFilter === 'dakhal'
                            ? day.closing?.actualDakhal ?? day.expectedDakhal
                            : walletFilter === 'account'
                              ? day.closing?.actualAccount ?? day.expectedAccount
                              : day.isClosed && day.closing
                                ? day.closing.actualDakhal + day.closing.actualAccount
                                : day.combinedAmount
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : filteredEntries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-5 py-7 text-center">
          <p className="text-sm font-bold text-slate-700">{t.noMatchingEntries}</p>
          <p className="mt-1 text-xs text-slate-400">{t.noRecordsHint}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredEntries.map((entry) => (
            <EntryRow
              key={entry.id}
              entry={entry}
              labelsMap={labelsMap}
              showDate
              onSelect={openEditEntryModal}
            />
          ))}
        </div>
      )}
    </div>
  );
};
