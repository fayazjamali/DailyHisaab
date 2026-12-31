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
import { WalletFilter } from '../types';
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

type TypeFilter = 'all' | 'in' | 'out';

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
    openOpeningAdjustModal,
    confirmOpening,
    openSettingsLabels,
    jumpToCloseDate,
    openDayReport,
  } = useHisaab();

  const [highlightedLabelId, setHighlightedLabelId] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [walletFilter, setWalletFilter] = useState<WalletFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [hideBalances, setHideBalances] = useState<boolean>(() => {
    try {
      return localStorage.getItem(PRIVACY_KEY) === '1';
    } catch {
      return false;
    }
  });

  const isUrdu = language === 'ur_roman';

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

  // Recent-first label strip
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
            ? isUrdu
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
  }, [activeLabels, isUrdu, labelsMap, language, snap.entries]);

  const highlightedChip = useMemo(
    () => labelChips.find((c) => c.id === highlightedLabelId) ?? null,
    [labelChips, highlightedLabelId]
  );

  const displayedEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return snap.entries.filter((e) => {
      if (typeFilter !== 'all' && e.type !== typeFilter) return false;
      if (walletFilter !== 'all') {
        if (e.type === 'transfer') {
          if (e.wallet !== walletFilter && e.toWallet !== walletFilter) return false;
        } else if (e.wallet !== walletFilter) {
          return false;
        }
      }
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
  }, [highlightedLabelId, labelsMap, searchQuery, snap.entries, typeFilter, walletFilter]);

  const filteredSum = useMemo(() => {
    let total = 0;
    for (const e of displayedEntries) {
      if (typeFilter === 'all' && e.type === 'transfer') continue;
      total += e.amount;
    }
    return roundMoney(total);
  }, [displayedEntries, typeFilter]);

  const hasActiveFilter = typeFilter !== 'all' || walletFilter !== 'all' || Boolean(highlightedLabelId);
  const totalTransfers = roundMoney(snap.transferDakhalToAccount + snap.transferAccountToDakhal);

  return (
    <div className="min-h-[100dvh] bg-[#F5F6F8] pb-24">
      {/* === Clean Airy Neobank Top Bar === */}
      <header className="px-4 pb-2 pt-2.5 safe-top">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#141518] p-0.5">
              <img
                src="./icons/rozkhata-logo.png"
                alt="RozKhata"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="truncate text-[16px] font-bold tracking-tight text-[#141518]">
                {t.appName}
              </h1>
              <button
                type="button"
                onClick={() => setLanguage(language === 'en' ? 'ur_roman' : 'en')}
                className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#141518] ring-1 ring-[#E2E5EC] transition-colors hover:bg-neutral-100"
              >
                {language === 'en' ? 'EN · UR' : 'UR · EN'}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleHideBalances}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-neutral-600 ring-1 ring-[#E2E5EC] transition-transform active:scale-90 hover:text-[#141518]"
              aria-label={hideBalances ? 'Show balances' : 'Hide balances'}
            >
              {hideBalances ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={onUpdateIconClick}
              className="relative flex h-8 w-8 items-center justify-center rounded-full bg-white text-neutral-700 ring-1 ring-[#E2E5EC] transition-transform active:scale-90 hover:text-[#141518]"
              aria-label={hasUpdate ? 'Update available' : 'Check for updates'}
              title={hasUpdate ? 'Update available — tap to open' : 'Check for updates'}
            >
              <RefreshCw className={`h-4 w-4 ${checkingUpdate ? 'animate-spin' : ''}`} />
              {hasUpdate && (
                <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[#9BD60C] ring-2 ring-[#F5F6F8]" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* === Compact Top Balance + Dual Wallet Cards (leaves maximum space for Transactions!) === */}
      <div className="space-y-2.5 px-4">
        {/* Compact Total Balance Card */}
        <section className="rounded-2xl bg-white px-3.5 py-2.5 surface-card">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-neutral-500">{t.totalBalance}</span>
            <button
              type="button"
              onClick={() => jumpToCloseDate(selectedDate)}
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                snap.isClosed
                  ? snap.hasPostCloseChange
                    ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                    : snap.mismatchStatus === 'matched'
                      ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                      : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                  : 'bg-[#F5F6F8] text-neutral-600'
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

          <div className="mt-1 flex items-baseline justify-between gap-2">
            <p className="text-[24px] font-bold leading-none tracking-tight text-[#141518] tabular-nums">
              {fmt(snap.combinedAmount)}
            </p>

            {/* Compact Came / Gone pills inline on the right */}
            <div className="flex shrink-0 items-center gap-1.5 text-[10.5px] font-bold tabular-nums">
              <button
                type="button"
                onClick={() => setTypeFilter((prev) => (prev === 'in' ? 'all' : 'in'))}
                className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 transition-all ${
                  typeFilter === 'in'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-emerald-50 text-emerald-700'
                }`}
                title={isUrdu ? 'Paisa Aaya filter' : 'Filter Money Came'}
              >
                <ArrowDownLeft className="h-3 w-3 stroke-[2.5]" />
                {fmt(totalGotToday)}
              </button>
              <button
                type="button"
                onClick={() => setTypeFilter((prev) => (prev === 'out' ? 'all' : 'out'))}
                className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 transition-all ${
                  typeFilter === 'out'
                    ? 'bg-rose-600 text-white'
                    : 'bg-rose-50 text-rose-600'
                }`}
                title={isUrdu ? 'Paisa Gaya filter' : 'Filter Money Gone'}
              >
                <ArrowUpRight className="h-3 w-3 stroke-[2.5]" />
                {fmt(snap.totalWentOut)}
              </button>
            </div>
          </div>
        </section>

        {/* Neobank-Inspired Compact Side-by-Side Wallet Cards (Tap to filter Dakhal / Account!) */}
        <section className="grid grid-cols-2 gap-2" aria-label="Wallets">
          <button
            type="button"
            onClick={() => setWalletFilter((prev) => (prev === 'dakhal' ? 'all' : 'dakhal'))}
            className={`surface-wallet-lime rounded-2xl px-3 py-2.5 text-left text-[#141518] transition-all active:scale-[0.98] ${
              walletFilter === 'dakhal' ? 'ring-2 ring-[#141518] ring-offset-1' : ''
            }`}
          >
            <div className="flex items-center justify-between text-[10.5px] font-bold text-[#141518]/75">
              <span className="inline-flex items-center gap-1">
                <Banknote className="h-3.5 w-3.5" />
                {t.dakhal}
              </span>
              {walletFilter === 'dakhal' && (
                <span className="rounded-full bg-[#141518] px-1.5 py-0.2 text-[8.5px] text-[#CEF560]">
                  ON
                </span>
              )}
            </div>
            <p className="mt-1 truncate text-[16px] font-bold leading-tight text-[#141518] tabular-nums">
              {fmt(snap.expectedDakhal)}
            </p>
            <p className="mt-0.5 truncate text-[10px] font-semibold text-[#141518]/70 tabular-nums">
              +{fmt(snap.dakhalGotToday)} {isToday ? (isUrdu ? 'aaj' : 'today') : ''}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setWalletFilter((prev) => (prev === 'account' ? 'all' : 'account'))}
            className={`surface-wallet-dark rounded-2xl px-3 py-2.5 text-left text-white transition-all active:scale-[0.98] ${
              walletFilter === 'account' ? 'ring-2 ring-[#CEF560] ring-offset-1' : ''
            }`}
          >
            <div className="flex items-center justify-between text-[10.5px] font-bold text-neutral-300">
              <span className="inline-flex items-center gap-1">
                <Smartphone className="h-3.5 w-3.5 text-[#CEF560]" />
                {t.account}
              </span>
              {walletFilter === 'account' && (
                <span className="rounded-full bg-[#CEF560] px-1.5 py-0.2 text-[8.5px] font-bold text-[#141518]">
                  ON
                </span>
              )}
            </div>
            <p className="mt-1 truncate text-[16px] font-bold leading-tight text-white tabular-nums">
              {fmt(snap.expectedAccount)}
            </p>
            <p className="mt-0.5 truncate text-[10px] font-medium text-neutral-400 tabular-nums">
              +{fmt(snap.accountGotToday)} {isToday ? (isUrdu ? 'aaj' : 'today') : ''}
            </p>
          </button>
        </section>

        {/* Compact Morning Opening Confirmation Banner */}
        {!snap.opening.confirmed && !snap.isClosed && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/90 px-3 py-2.5">
            <div className="flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex items-center gap-1 text-[11px] font-bold text-amber-900">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                    <span>
                      {snap.opening.sourceType === 'initial'
                        ? t.confirmOpeningInitial
                        : t.confirmOpeningTitle}
                    </span>
                  </p>
                  <p className="mt-0.5 flex flex-wrap gap-x-2 text-[10.5px] font-medium text-amber-800 tabular-nums">
                    <span className="whitespace-nowrap">
                      {t.dakhal}: <strong>{fmt(snap.opening.dakhal)}</strong>
                    </span>
                    <span className="whitespace-nowrap">
                      {t.account}: <strong>{fmt(snap.opening.account)}</strong>
                    </span>
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openOpeningAdjustModal(selectedDate)}
                    className="h-7 rounded-full border border-amber-300 bg-white px-2.5 text-[10.5px] font-bold text-amber-900"
                  >
                    {t.adjustOpening}
                  </button>
                  <button
                    type="button"
                    onClick={() => confirmOpening(selectedDate)}
                    className="inline-flex h-7 items-center gap-1 rounded-full bg-amber-600 px-2.5 text-[10.5px] font-bold text-white"
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    {t.confirmAsIs}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* === Transactions Container (High up on screen!) === */}
        <section className="rounded-2xl bg-white p-3 surface-card space-y-2.5" aria-label="Transactions">
          {/* Header: Title + Date Switcher + Search/WhatsApp */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex shrink-0 items-center gap-1.5">
              <h2 className="text-[14px] font-bold text-[#141518] whitespace-nowrap">
                Transactions
              </h2>
              <span className="rounded-full bg-[#F5F6F8] px-2 py-0.5 text-[10.5px] font-bold text-neutral-500 tabular-nums">
                {displayedEntries.length}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {/* Date Switcher */}
              <div className="flex shrink-0 items-center gap-0.5 rounded-full bg-[#F5F6F8] p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDate(addDays(selectedDate, -1));
                    setHighlightedLabelId(null);
                  }}
                  className="flex h-6 w-6 items-center justify-center rounded-full text-neutral-600 hover:bg-white"
                  aria-label="Previous day"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <label className="relative flex cursor-pointer items-center gap-1 px-1 text-[10.5px] font-bold text-[#141518] whitespace-nowrap">
                  <Calendar className="h-3 w-3 text-neutral-400" />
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
                  className="flex h-6 w-6 items-center justify-center rounded-full text-neutral-600 hover:bg-white disabled:opacity-30"
                  aria-label="Next day"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowSearch((v) => !v)}
                className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                  showSearch || searchQuery
                    ? 'bg-[#141518] text-[#CEF560]'
                    : 'bg-[#F5F6F8] text-neutral-600 hover:bg-neutral-200'
                }`}
                aria-label="Search"
              >
                <Search className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => openDayReport(selectedDate)}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                aria-label={t.whatsappReport}
                title={t.whatsappReport}
              >
                <MessageCircle className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Expandable Search Input */}
          {(showSearch || searchQuery) && (
            <div className="relative animate-fade-in">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
              <input
                type="search"
                placeholder={isUrdu ? 'Entry ya label dhoondein...' : 'Search entries or labels...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 w-full rounded-xl border border-[#EAECEF] bg-[#F8F9FB] pl-8 pr-8 text-[12.5px] font-medium text-[#141518] placeholder:text-neutral-400 focus:border-[#141518] focus:bg-white focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-neutral-400 hover:text-[#141518]"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}

          {/* === Requested Filters: All | Money Came | Money Gone + Account Money | Dakhal === */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setTypeFilter('all');
                setWalletFilter('all');
                setHighlightedLabelId(null);
              }}
              className={`inline-flex h-7 shrink-0 items-center rounded-full px-2.5 text-[10.5px] font-bold transition-colors ${
                typeFilter === 'all' && walletFilter === 'all' && !highlightedLabelId
                  ? 'bg-[#141518] text-white'
                  : 'bg-[#F5F6F8] text-neutral-600 hover:bg-neutral-200'
              }`}
            >
              {t.all}
            </button>

            <button
              type="button"
              onClick={() => setTypeFilter((prev) => (prev === 'in' ? 'all' : 'in'))}
              className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-2.5 text-[10.5px] font-bold transition-colors ${
                typeFilter === 'in'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
              }`}
            >
              <ArrowDownLeft className="h-3 w-3 stroke-[2.5]" />
              {isUrdu ? 'Paisa Aaya' : 'Money Came'}
            </button>

            <button
              type="button"
              onClick={() => setTypeFilter((prev) => (prev === 'out' ? 'all' : 'out'))}
              className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-2.5 text-[10.5px] font-bold transition-colors ${
                typeFilter === 'out'
                  ? 'bg-rose-600 text-white'
                  : 'bg-rose-50 text-rose-600 hover:bg-rose-100'
              }`}
            >
              <ArrowUpRight className="h-3 w-3 stroke-[2.5]" />
              {isUrdu ? 'Paisa Gaya' : 'Money Gone'}
            </button>

            <button
              type="button"
              onClick={() => setWalletFilter((prev) => (prev === 'account' ? 'all' : 'account'))}
              className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-2.5 text-[10.5px] font-bold transition-colors ${
                walletFilter === 'account'
                  ? 'bg-[#141518] text-[#CEF560]'
                  : 'bg-[#F5F6F8] text-neutral-700 hover:bg-neutral-200'
              }`}
            >
              <Smartphone className="h-3 w-3" />
              {isUrdu ? 'Account Raqam' : 'Account'}
            </button>

            <button
              type="button"
              onClick={() => setWalletFilter((prev) => (prev === 'dakhal' ? 'all' : 'dakhal'))}
              className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-2.5 text-[10.5px] font-bold transition-colors ${
                walletFilter === 'dakhal'
                  ? 'bg-[#CEF560] text-[#141518] ring-1 ring-[#141518]'
                  : 'bg-[#F5F6F8] text-neutral-700 hover:bg-neutral-200'
              }`}
            >
              <Banknote className="h-3 w-3" />
              {t.dakhal}
            </button>
          </div>

          {/* Label Filter Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            {labelChips.map((chip) => {
              const active = highlightedLabelId === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setHighlightedLabelId((prev) => (prev === chip.id ? null : chip.id))}
                  className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold transition-all active:scale-95"
                  style={
                    active
                      ? {
                          backgroundColor: chip.color,
                          borderColor: chip.color,
                          color: '#FFFFFF',
                        }
                      : {
                          backgroundColor: chip.total > 0 ? hexToRgba(chip.color, 0.06) : '#FFFFFF',
                          borderColor: chip.total > 0 ? hexToRgba(chip.color, 0.3) : '#EAECEF',
                          color: chip.total > 0 ? '#141518' : '#71717A',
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
                      className={`rounded-full px-1 text-[9.5px] font-bold tabular-nums ${
                        active ? 'bg-white/25 text-white' : 'text-neutral-500'
                      }`}
                    >
                      {fmt(chip.total)}
                    </span>
                  )}
                </button>
              );
            })}
            <button
              type="button"
              onClick={openSettingsLabels}
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full border border-dashed border-neutral-300 bg-white px-2.5 text-[11px] font-semibold text-neutral-500 hover:text-[#141518]"
              aria-label={t.manage}
            >
              <Settings2 className="h-3 w-3" />
              {t.manage}
            </button>
          </div>

          {/* Active Filter Subtotal Banner */}
          {hasActiveFilter && (
            <div
              className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-bold animate-pop-in"
              style={
                highlightedChip
                  ? { backgroundColor: highlightedChip.color, color: '#FFFFFF' }
                  : { backgroundColor: '#F5F6F8', color: '#141518' }
              }
            >
              <span className="truncate">
                {[
                  walletFilter === 'account' ? t.account : walletFilter === 'dakhal' ? t.dakhal : null,
                  typeFilter === 'in'
                    ? isUrdu
                      ? 'Paisa Aaya'
                      : 'Money Came'
                    : typeFilter === 'out'
                      ? isUrdu
                        ? 'Paisa Gaya'
                        : 'Money Gone'
                      : null,
                  highlightedChip ? highlightedChip.label : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}{' '}
                ({displayedEntries.length})
              </span>
              <div className="flex shrink-0 items-center gap-2">
                <span className="tabular-nums">{fmt(filteredSum)}</span>
                <button
                  type="button"
                  onClick={() => {
                    setTypeFilter('all');
                    setWalletFilter('all');
                    setHighlightedLabelId(null);
                  }}
                  className={`rounded-full p-0.5 ${
                    highlightedChip ? 'bg-white/20 text-white' : 'bg-white text-neutral-600'
                  }`}
                  aria-label={t.clear}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {totalTransfers > 0 && !hasActiveFilter && (
            <div className="flex items-center justify-between rounded-xl bg-[#F8F9FB] px-3 py-1.5 text-[11px] text-neutral-600 ring-1 ring-[#EAECEF]">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <ArrowLeftRight className="h-3.5 w-3.5 text-[#141518]" />
                {t.internalTransfers}
              </span>
              <span className="font-bold text-[#141518] tabular-nums">
                {snap.transferDakhalToAccount > 0 ? `D→A ${fmt(snap.transferDakhalToAccount)}` : ''}
                {snap.transferDakhalToAccount > 0 && snap.transferAccountToDakhal > 0 ? ' · ' : ''}
                {snap.transferAccountToDakhal > 0 ? `A→D ${fmt(snap.transferAccountToDakhal)}` : ''}
              </span>
            </div>
          )}

          {!isToday && (
            <div className="flex items-center justify-between rounded-xl bg-[#F8F9FB] px-3 py-1.5 text-xs ring-1 ring-[#EAECEF]">
              <span className="font-medium text-neutral-600">{formatDisplayDate(selectedDate)}</span>
              <button
                type="button"
                onClick={() => {
                  setSelectedDate(todayISO);
                  setHighlightedLabelId(null);
                }}
                className="font-bold text-[#141518] underline underline-offset-2"
              >
                {t.backToToday}
              </button>
            </div>
          )}

          {/* Transactions List */}
          {displayedEntries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E2E5EC] bg-[#FAFBFD] px-5 py-7 text-center">
              <p className="text-sm font-bold text-[#141518]">
                {hasActiveFilter
                  ? isUrdu
                    ? 'Is filter mein koi entry nahi'
                    : 'No matching entries'
                  : searchQuery
                    ? 'No matching entries'
                    : t.noEntriesYet}
              </p>
              <p className="mt-1 text-xs text-neutral-400">
                {hasActiveFilter
                  ? isUrdu
                    ? 'Filter saaf karne ke liye All dabayein.'
                    : 'Tap All above to show all entries.'
                  : isUrdu
                    ? 'Neeche + button dabakar entry shuru karein.'
                    : 'Tap the + button below to add Money In, Money Go, or Transfer.'}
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

          {!hasActiveFilter && snap.entries.length > 0 && (
            <button
              type="button"
              onClick={() => jumpToCloseDate(selectedDate)}
              className="flex h-10 w-full items-center justify-center rounded-xl bg-[#F5F6F8] text-xs font-bold text-[#141518] ring-1 ring-[#EAECEF] hover:bg-neutral-200/70"
            >
              {snap.isClosed ? t.viewClosingLink : t.closeDayLink}
            </button>
          )}
        </section>
      </div>
    </div>
  );
};
