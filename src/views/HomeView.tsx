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
  Eye,
  EyeOff,
  Lock,
  MessageCircle,
  RefreshCw,
  Search,
  Settings2,
  Smartphone,
  X,
} from 'lucide-react';
import { useHisaab } from '../context/HisaabContext';
import { EntryRow } from '../components/EntryRow';
import { getEntryDisplayLabels, roundMoney } from '../utils/calculations';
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

interface HomeViewProps {
  hasUpdate?: boolean;
  checkingUpdate?: boolean;
  onUpdateIconClick?: () => void;
}

const PRIVACY_KEY = 'rozkhata_hide_balances';

export const HomeView: React.FC<HomeViewProps> = ({
  hasUpdate = false,
  checkingUpdate = false,
  onUpdateIconClick,
}) => {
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
  const [searchQuery, setSearchQuery] = useState('');
  const [hideBalances, setHideBalances] = useState<boolean>(() => {
    try {
      return localStorage.getItem(PRIVACY_KEY) === '1';
    } catch {
      return false;
    }
  });

  const toggleHideBalances = () => {
    setHideBalances((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(PRIVACY_KEY, next ? '1' : '0');
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const fmt = (val: number) => (hideBalances ? 'Rs. ••••' : formatPKR(val));

  const todayISO = getTodayISO();
  const isToday = selectedDate === todayISO;
  const snap = getDaySnapshot(selectedDate);
  const totalGotToday = roundMoney(snap.dakhalGotToday + snap.accountGotToday);

  // Build recent-first label strip with accurate multi-label totals
  const labelChips = useMemo(() => {
    const statsMap = new Map<
      string,
      { total: number; count: number; name: string; urduName?: string; color: string; direction: 'in' | 'out' | 'both' }
    >();
    for (const e of snap.entries) {
      if (e.type === 'transfer') continue;
      for (const info of getEntryDisplayLabels(e, labelsMap)) {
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

    // activeLabels is ALREADY sorted most-recently-used first!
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
    const q = searchQuery.trim().toLowerCase();
    return snap.entries.filter((e) => {
      if (highlightedLabelId) {
        if (e.type === 'transfer') return false;
        const infos = getEntryDisplayLabels(e, labelsMap);
        if (!infos.some((info) => info.id === highlightedLabelId)) return false;
      }
      if (!q) return true;
      const inDesc = e.description.toLowerCase().includes(q);
      const inAmt = String(e.amount).includes(q);
      const inWallet = e.wallet.toLowerCase().includes(q) || (e.toWallet?.toLowerCase().includes(q) ?? false);
      const inLabels =
        e.type !== 'transfer' &&
        getEntryDisplayLabels(e, labelsMap).some(
          (l) => l.name.toLowerCase().includes(q) || (l.urduName?.toLowerCase().includes(q) ?? false)
        );
      return inDesc || inAmt || inWallet || inLabels;
    });
  }, [highlightedLabelId, labelsMap, searchQuery, snap.entries]);

  const totalTransfers = roundMoney(snap.transferDakhalToAccount + snap.transferAccountToDakhal);

  return (
    <div className="min-h-[100dvh] bg-white pb-24">
      {/* === EasyKhata-Inspired Obsidian Top Header === */}
      <header className="surface-header-dark px-4 pb-7 pt-3 text-white safe-top">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-black ring-1 ring-white/20">
              <img
                src="./icons/rozkhata-logo.png"
                alt="RozKhata"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-[16px] font-bold tracking-tight text-white">
                  {t.appName}
                </h1>
                <button
                  type="button"
                  onClick={() => setLanguage(language === 'en' ? 'ur_roman' : 'en')}
                  className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-emerald-300 transition-colors hover:bg-white/20"
                >
                  {language === 'en' ? 'EN · UR' : 'UR · EN'}
                </button>
              </div>
              <p className="text-[10.5px] font-medium text-slate-400">
                {t.dakhal} &amp; {t.account}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onUpdateIconClick}
            className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-emerald-400 transition-transform active:scale-90 hover:bg-white/15"
            aria-label={hasUpdate ? 'Update available' : 'Check for updates'}
            title={hasUpdate ? 'Update available — tap to open' : 'Check for updates'}
          >
            <RefreshCw className={`h-[18px] w-[18px] ${checkingUpdate ? 'animate-spin' : ''}`} />
            {hasUpdate && (
              <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#0E1614]" />
            )}
          </button>
        </div>
      </header>

      {/* === Rounded White Sheet Rising Over Dark Header === */}
      <div className="-mt-4 space-y-3.5 rounded-t-[28px] bg-white px-4 pt-4">
        {/* Total Balance Row + Eye Privacy Toggle + Status Pill */}
        <section>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-[12.5px] font-semibold text-slate-500">{t.totalBalance}</span>
              <button
                type="button"
                onClick={toggleHideBalances}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label={hideBalances ? 'Show balances' : 'Hide balances'}
              >
                {hideBalances ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            <button
              type="button"
              onClick={() => jumpToCloseDate(selectedDate)}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                snap.isClosed
                  ? snap.hasPostCloseChange
                    ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
                    : snap.mismatchStatus === 'matched'
                      ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                      : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {snap.isClosed ? (
                <Lock className="h-2.5 w-2.5" />
              ) : (
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              )}
              {snap.isClosed
                ? snap.hasPostCloseChange
                  ? t.dayClosedEdited
                  : snap.mismatchStatus === 'matched'
                    ? t.dayClosedMatched
                    : t.dayClosedMismatch
                : t.dayOpenStatus}
            </button>
          </div>

          <p className="mt-1 text-[30px] font-bold leading-none tracking-tight text-slate-900 tabular-nums">
            {fmt(snap.combinedAmount)}
          </p>

          {/* EasyKhata-style Pastel Summary Pills (Got Today & Went Out Today) */}
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <div className="flex items-center gap-2.5 rounded-2xl bg-emerald-50/90 px-3 py-3 ring-1 ring-emerald-100/80">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm">
                <ArrowDownLeft className="h-4 w-4 stroke-[2.6]" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-[16px] font-bold leading-tight text-emerald-700 tabular-nums">
                  {fmt(totalGotToday)}
                </p>
                <p className="text-[10.5px] font-semibold text-emerald-700/80">
                  {isToday ? 'Got Today' : 'Got This Day'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-2xl bg-rose-50/90 px-3 py-3 ring-1 ring-rose-100/80">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-500 text-white shadow-sm">
                <ArrowUpRight className="h-4 w-4 stroke-[2.6]" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-[16px] font-bold leading-tight text-rose-600 tabular-nums">
                  {fmt(snap.totalWentOut)}
                </p>
                <p className="text-[10.5px] font-semibold text-rose-600/80">
                  {isToday ? t.wentOutToday : t.wentOutDay}
                </p>
              </div>
            </div>
          </div>

          {/* Two Wallet Cards: Dakhal & Account + exact daily received breakdown */}
          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-slate-50/90 px-3 py-2.5 ring-1 ring-slate-100">
              <div className="flex items-center justify-between text-[10.5px] font-semibold text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Banknote className="h-3.5 w-3.5 text-emerald-600" />
                  {t.dakhalAmount}
                </span>
              </div>
              <p className="mt-0.5 text-[16.5px] font-bold text-slate-900 tabular-nums">
                {fmt(snap.expectedDakhal)}
              </p>
              <p className="mt-0.5 text-[10px] font-medium text-emerald-700 tabular-nums">
                {t.dakhalGotToday}: {fmt(snap.dakhalGotToday)}
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50/90 px-3 py-2.5 ring-1 ring-slate-100">
              <div className="flex items-center justify-between text-[10.5px] font-semibold text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Smartphone className="h-3.5 w-3.5 text-blue-600" />
                  {t.accountAmount}
                </span>
              </div>
              <p className="mt-0.5 text-[16.5px] font-bold text-slate-900 tabular-nums">
                {fmt(snap.expectedAccount)}
              </p>
              <p className="mt-0.5 text-[10px] font-medium text-emerald-700 tabular-nums">
                {t.accountGotToday}: {fmt(snap.accountGotToday)}
              </p>
            </div>
          </div>
        </section>

        {/* Quick Action Pills (Clean & Minimal) */}
        <section className="grid grid-cols-3 gap-2" aria-label="Quick Actions">
          <button
            type="button"
            onClick={() => openNewEntryModal('in', selectedDate)}
            className="inline-flex h-10 items-center justify-center gap-1 whitespace-nowrap rounded-full bg-emerald-600 px-1.5 text-[11.5px] font-bold text-white shadow-sm transition-transform active:scale-95 hover:bg-emerald-700"
          >
            <ArrowDownLeft className="h-3.5 w-3.5 shrink-0 stroke-[2.5]" />
            <span>{t.moneyIn}</span>
          </button>

          <button
            type="button"
            onClick={() => openNewEntryModal('out', selectedDate)}
            className="inline-flex h-10 items-center justify-center gap-1 whitespace-nowrap rounded-full bg-rose-500 px-1.5 text-[11.5px] font-bold text-white shadow-sm transition-transform active:scale-95 hover:bg-rose-600"
          >
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 stroke-[2.5]" />
            <span>{t.moneyOut}</span>
          </button>

          <button
            type="button"
            onClick={() => openNewEntryModal('transfer', selectedDate)}
            className="inline-flex h-10 items-center justify-center gap-1 whitespace-nowrap rounded-full bg-slate-100 px-1.5 text-[11.5px] font-bold text-slate-800 transition-transform active:scale-95 hover:bg-slate-200"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 stroke-[2.4] text-blue-600" />
            <span>{t.transfer}</span>
          </button>
        </section>

        {/* Morning Opening Confirmation Banner (compact) */}
        {!snap.opening.confirmed && !snap.isClosed && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5">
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
                  <span>
                    {t.dakhal}: <strong>{fmt(snap.opening.dakhal)}</strong>
                  </span>
                  <span>
                    {t.account}: <strong>{fmt(snap.opening.account)}</strong>
                  </span>
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => confirmOpening(selectedDate)}
                  className="inline-flex h-8 items-center justify-center gap-1 rounded-full bg-amber-600 px-2.5 text-[11px] font-bold text-white"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {t.confirmAsIs}
                </button>
                <button
                  type="button"
                  onClick={() => openOpeningAdjustModal(selectedDate)}
                  className="inline-flex h-8 items-center justify-center rounded-full border border-amber-300 bg-white px-2.5 text-[11px] font-bold text-amber-900"
                >
                  {t.adjustOpening}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* EasyKhata-style Search + WhatsApp Report + Date Switcher */}
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[13px] font-bold text-slate-900">
              {isToday ? t.todayEntries : t.dayEntries}
              <span className="ml-1.5 text-xs font-semibold text-slate-400">
                ({displayedEntries.length})
              </span>
            </h2>

            {/* Compact Date Switcher Pill */}
            <div className="flex shrink-0 items-center gap-0.5 rounded-full bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => {
                  setSelectedDate(addDays(selectedDate, -1));
                  setHighlightedLabelId(null);
                }}
                className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 hover:bg-white"
                aria-label="Previous day"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <label className="relative flex cursor-pointer items-center gap-1 px-1.5 text-[11px] font-bold text-slate-800 whitespace-nowrap">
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
                className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 hover:bg-white disabled:opacity-30"
                aria-label="Next day"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                placeholder={language === 'ur_roman' ? 'Entry dhoondein...' : 'Search entries or labels'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-10 w-full rounded-xl bg-slate-50 pl-9 pr-3 text-[13px] font-medium text-slate-900 placeholder:text-slate-400 ring-1 ring-slate-200/80 focus:bg-white focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => openDayReport(selectedDate)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100"
              aria-label={t.whatsappReport}
              title={t.whatsappReport}
            >
              <MessageCircle className="h-[18px] w-[18px]" />
            </button>

            <button
              type="button"
              onClick={openSettingsLabels}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-600 ring-1 ring-slate-200/80 hover:bg-slate-100"
              aria-label={t.manage}
              title="Manage Labels"
            >
              <Settings2 className="h-[18px] w-[18px]" />
            </button>
          </div>
        </section>

        {/* Recent-First Label Highlight Strip (Tap to highlight total & filter) */}
        <section className="space-y-2" aria-label="Labels">
          <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            {labelChips.map((chip) => {
              const active = highlightedLabelId === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setHighlightedLabelId((prev) => (prev === chip.id ? null : chip.id))}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[11.5px] font-semibold transition-all active:scale-95"
                  style={
                    active
                      ? {
                          backgroundColor: chip.color,
                          borderColor: chip.color,
                          color: '#FFFFFF',
                          boxShadow: `0 4px 12px ${hexToRgba(chip.color, 0.28)}`,
                        }
                      : {
                          backgroundColor: chip.total > 0 ? hexToRgba(chip.color, 0.06) : '#FFFFFF',
                          borderColor: chip.total > 0 ? hexToRgba(chip.color, 0.35) : '#E2E8F0',
                          color: chip.total > 0 ? '#0F172A' : '#64748B',
                        }
                  }
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: active ? '#FFFFFF' : chip.color }}
                  />
                  <span className="whitespace-nowrap">{chip.label}</span>
                  {chip.total > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[9.5px] font-bold tabular-nums ${
                        active ? 'bg-white/25 text-white' : 'bg-white text-slate-700'
                      }`}
                    >
                      {fmt(chip.total)}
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
                  {fmt(highlightedChip.total)}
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

        {totalTransfers > 0 && (
          <div className="flex items-center justify-between rounded-xl bg-blue-50/70 px-3 py-1.5 text-[11px] text-blue-700">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <ArrowLeftRight className="h-3.5 w-3.5" />
              {t.internalTransfers}
            </span>
            <span className="font-bold tabular-nums">
              {snap.transferDakhalToAccount > 0 ? `D→A ${fmt(snap.transferDakhalToAccount)}` : ''}
              {snap.transferDakhalToAccount > 0 && snap.transferAccountToDakhal > 0 ? ' · ' : ''}
              {snap.transferAccountToDakhal > 0 ? `A→D ${fmt(snap.transferAccountToDakhal)}` : ''}
            </span>
          </div>
        )}

        {/* Back to Today pill */}
        {!isToday && (
          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-1.5 text-xs ring-1 ring-slate-200/70">
            <span className="font-medium text-slate-600">{formatDisplayDate(selectedDate)}</span>
            <button
              type="button"
              onClick={() => {
                setSelectedDate(todayISO);
                setHighlightedLabelId(null);
              }}
              className="font-bold text-emerald-700"
            >
              {t.backToToday}
            </button>
          </div>
        )}

        {/* Entries List */}
        <section className="space-y-2 pb-4" aria-label="Entries">
          {displayedEntries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-5 py-8 text-center">
              <p className="text-sm font-bold text-slate-700">
                {highlightedChip ? t.noLabelEntries : searchQuery ? 'No matching entries' : t.noEntriesYet}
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

          {!highlightedChip && snap.entries.length > 0 && (
            <button
              type="button"
              onClick={() => jumpToCloseDate(selectedDate)}
              className="mt-2 flex h-10 w-full items-center justify-center rounded-2xl bg-slate-50 text-xs font-bold text-slate-700 ring-1 ring-slate-200/70 hover:bg-slate-100"
            >
              {snap.isClosed ? t.viewClosingLink : t.closeDayLink}
            </button>
          )}
        </section>
      </div>
    </div>
  );
};
