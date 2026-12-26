import {
  CustomLabel,
  DailyRecord,
  DaySnapshot,
  ResolvedOpening,
  TransactionEntry,
  WalletFilter,
} from '../types';
import {
  UNCATEGORIZED_COLOR,
  UNCATEGORIZED_LABEL_ID,
  UNCATEGORIZED_LABEL_NAME,
} from './format';

export function roundMoney(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
}

export function getEntryDisplayLabel(
  entry: TransactionEntry,
  labelsMap: Record<string, CustomLabel>
): { id: string; name: string; urduName?: string; color: string; isArchivedOrDeleted: boolean } {
  if (entry.labelId && labelsMap[entry.labelId]) {
    const lbl = labelsMap[entry.labelId];
    return {
      id: lbl.id,
      name: lbl.name,
      urduName: lbl.urduName,
      color: lbl.color,
      isArchivedOrDeleted: lbl.archived,
    };
  }
  if (entry.labelSnapshot) {
    return {
      id: entry.labelId || `hist_${entry.labelSnapshot.toLowerCase().replace(/\s+/g, '_')}`,
      name: entry.labelSnapshot,
      urduName: entry.labelUrduSnapshot || undefined,
      color: entry.labelColorSnapshot || UNCATEGORIZED_COLOR,
      isArchivedOrDeleted: true,
    };
  }
  return {
    id: UNCATEGORIZED_LABEL_ID,
    name: UNCATEGORIZED_LABEL_NAME,
    urduName: 'Bina Label',
    color: UNCATEGORIZED_COLOR,
    isArchivedOrDeleted: false,
  };
}

function summarizeDayFlows(entriesForDay: TransactionEntry[]) {
  let dakhalIn = 0;
  let accountIn = 0;
  let dakhalOut = 0;
  let accountOut = 0;
  let transferDakhalToAccount = 0;
  let transferAccountToDakhal = 0;

  for (const e of entriesForDay) {
    const amt = Number(e.amount) || 0;
    if (e.type === 'in') {
      if (e.wallet === 'dakhal') dakhalIn += amt;
      else accountIn += amt;
    } else if (e.type === 'out') {
      if (e.wallet === 'dakhal') dakhalOut += amt;
      else accountOut += amt;
    } else if (e.type === 'transfer') {
      if (e.wallet === 'dakhal' && e.toWallet === 'account') transferDakhalToAccount += amt;
      else if (e.wallet === 'account' && e.toWallet === 'dakhal') transferAccountToDakhal += amt;
    }
  }

  return {
    dakhalIn: roundMoney(dakhalIn),
    accountIn: roundMoney(accountIn),
    dakhalOut: roundMoney(dakhalOut),
    accountOut: roundMoney(accountOut),
    transferDakhalToAccount: roundMoney(transferDakhalToAccount),
    transferAccountToDakhal: roundMoney(transferAccountToDakhal),
  };
}

function groupEntriesByDate(entries: TransactionEntry[]): Record<string, TransactionEntry[]> {
  const grouped: Record<string, TransactionEntry[]> = {};
  for (const e of entries) {
    if (!grouped[e.date]) grouped[e.date] = [];
    grouped[e.date].push(e);
  }
  return grouped;
}

export function resolveOpeningForDate(
  targetDate: string,
  entriesByDate: Record<string, TransactionEntry[]>,
  dailyRecords: Record<string, DailyRecord>
): ResolvedOpening {
  const explicit = dailyRecords[targetDate];
  if (explicit && (explicit.openingConfirmed || explicit.openingSourceType === 'manual')) {
    return {
      dakhal: roundMoney(explicit.openingDakhal),
      account: roundMoney(explicit.openingAccount),
      sourceDate: explicit.openingSourceDate,
      sourceType: explicit.openingSourceType,
      confirmed: explicit.openingConfirmed,
      adjustments: explicit.openingAdjustmentHistory ?? [],
    };
  }

  const priorDateSet = new Set<string>();
  for (const d of Object.keys(entriesByDate)) {
    if (d < targetDate) priorDateSet.add(d);
  }
  for (const d of Object.keys(dailyRecords)) {
    if (d < targetDate) priorDateSet.add(d);
  }

  const priorDates = Array.from(priorDateSet).sort();
  if (priorDates.length === 0) {
    return {
      dakhal: 0,
      account: 0,
      sourceDate: null,
      sourceType: 'initial',
      confirmed: false,
      adjustments: explicit?.openingAdjustmentHistory ?? [],
    };
  }

  let runningDakhal = 0;
  let runningAccount = 0;
  let lastSourceDate: string | null = null;
  let lastSourceType: ResolvedOpening['sourceType'] = 'initial';

  for (const d of priorDates) {
    const rec = dailyRecords[d];
    let dayOpenD = runningDakhal;
    let dayOpenA = runningAccount;
    if (rec && (rec.openingConfirmed || rec.openingSourceType === 'manual')) {
      dayOpenD = rec.openingDakhal;
      dayOpenA = rec.openingAccount;
    }

    if (rec && rec.isClosed && rec.closing) {
      runningDakhal = rec.closing.actualDakhal;
      runningAccount = rec.closing.actualAccount;
      lastSourceDate = d;
      lastSourceType = 'verified_closing';
    } else {
      const flows = summarizeDayFlows(entriesByDate[d] ?? []);
      runningDakhal = roundMoney(
        dayOpenD + flows.dakhalIn - flows.dakhalOut - flows.transferDakhalToAccount + flows.transferAccountToDakhal
      );
      runningAccount = roundMoney(
        dayOpenA + flows.accountIn - flows.accountOut - flows.transferAccountToDakhal + flows.transferDakhalToAccount
      );
      lastSourceDate = d;
      lastSourceType = 'unclosed_carry';
    }
  }

  return {
    dakhal: roundMoney(runningDakhal),
    account: roundMoney(runningAccount),
    sourceDate: lastSourceDate,
    sourceType: lastSourceType,
    confirmed: false,
    adjustments: explicit?.openingAdjustmentHistory ?? [],
  };
}

export function getMismatchStatus(diffDakhal: number, diffAccount: number): 'matched' | 'over' | 'short' | 'mixed' {
  const d = roundMoney(diffDakhal);
  const a = roundMoney(diffAccount);
  if (d === 0 && a === 0) return 'matched';
  if (d >= 0 && a >= 0) return 'over';
  if (d <= 0 && a <= 0) return 'short';
  return 'mixed';
}

export function computeDaySnapshot(
  date: string,
  allEntries: TransactionEntry[],
  dailyRecords: Record<string, DailyRecord>
): DaySnapshot {
  const entriesByDate = groupEntriesByDate(allEntries);
  const opening = resolveOpeningForDate(date, entriesByDate, dailyRecords);
  const dayEntries = [...(entriesByDate[date] ?? [])].sort((a, b) => b.timestamp - a.timestamp);
  const flows = summarizeDayFlows(dayEntries);

  const expectedDakhal = roundMoney(
    opening.dakhal + flows.dakhalIn - flows.dakhalOut - flows.transferDakhalToAccount + flows.transferAccountToDakhal
  );
  const expectedAccount = roundMoney(
    opening.account + flows.accountIn - flows.accountOut - flows.transferAccountToDakhal + flows.transferDakhalToAccount
  );

  const rec = dailyRecords[date];
  const isClosed = Boolean(rec?.isClosed && rec.closing);
  const closing = rec?.closing ?? null;

  const liveDiffDakhal = isClosed && closing ? roundMoney(closing.actualDakhal - expectedDakhal) : null;
  const liveDiffAccount = isClosed && closing ? roundMoney(closing.actualAccount - expectedAccount) : null;

  const hasPostCloseChange = Boolean(
    isClosed &&
      closing &&
      (Math.abs(expectedDakhal - closing.expectedDakhalAtClose) > 0.001 ||
        Math.abs(expectedAccount - closing.expectedAccountAtClose) > 0.001 ||
        closing.lastModifiedAfterCloseAt)
  );

  const mismatchStatus =
    isClosed && liveDiffDakhal !== null && liveDiffAccount !== null
      ? getMismatchStatus(liveDiffDakhal, liveDiffAccount)
      : 'open';

  return {
    date,
    opening,
    dakhalIn: flows.dakhalIn,
    accountIn: flows.accountIn,
    dakhalOut: flows.dakhalOut,
    accountOut: flows.accountOut,
    transferDakhalToAccount: flows.transferDakhalToAccount,
    transferAccountToDakhal: flows.transferAccountToDakhal,
    expectedDakhal,
    expectedAccount,
    combinedAmount: roundMoney(expectedDakhal + expectedAccount),
    totalWentOut: roundMoney(flows.dakhalOut + flows.accountOut),
    dakhalGotToday: flows.dakhalIn,
    accountGotToday: flows.accountIn,
    entries: dayEntries,
    isClosed,
    closing,
    hasPostCloseChange,
    liveDiffDakhal,
    liveDiffAccount,
    mismatchStatus,
  };
}

export interface LabelSpendBreakdown {
  id: string;
  name: string;
  urduName?: string;
  color: string;
  kind: 'in' | 'out' | 'both';
  total: number;
  count: number;
  isHistorical: boolean;
}

export interface RangeSummary {
  entries: TransactionEntry[];
  allRangeEntries: TransactionEntry[];
  dakhalIn: number;
  accountIn: number;
  totalIn: number;
  dakhalOut: number;
  accountOut: number;
  totalOut: number;
  netChange: number;
  transferTotal: number;
  selectedLabelTotal: number;
  selectedLabelCount: number;
  labelBreakdown: LabelSpendBreakdown[];
  inLabelBreakdown: LabelSpendBreakdown[];
  mismatchDates: string[];
  dailySnapshots: DaySnapshot[];
}

export function computeRangeSummary(
  startDate: string,
  endDate: string,
  allEntries: TransactionEntry[],
  dailyRecords: Record<string, DailyRecord>,
  walletFilter: WalletFilter,
  selectedLabelIds: string[],
  labelsMap: Record<string, CustomLabel>
): RangeSummary {
  const safeStart = startDate <= endDate ? startDate : endDate;
  const safeEnd = startDate <= endDate ? endDate : startDate;

  const allRangeEntries = allEntries
    .filter((e) => e.date >= safeStart && e.date <= safeEnd)
    .sort((a, b) => b.timestamp - a.timestamp);

  const walletEntries = allRangeEntries.filter((e) => {
    if (walletFilter === 'all') return true;
    if (e.type === 'transfer') {
      return e.wallet === walletFilter || e.toWallet === walletFilter;
    }
    return e.wallet === walletFilter;
  });

  let dakhalIn = 0;
  let accountIn = 0;
  let dakhalOut = 0;
  let accountOut = 0;
  let transferTotal = 0;

  const outTotalsMap = new Map<string, LabelSpendBreakdown>();
  const inTotalsMap = new Map<string, LabelSpendBreakdown>();

  for (const e of walletEntries) {
    const amt = Number(e.amount) || 0;
    if (e.type === 'in') {
      if (e.wallet === 'dakhal') dakhalIn += amt;
      else accountIn += amt;

      if (e.labelId || e.labelSnapshot) {
        const info = getEntryDisplayLabel(e, labelsMap);
        const prev = inTotalsMap.get(info.id);
        if (prev) {
          prev.total = roundMoney(prev.total + amt);
          prev.count += 1;
        } else {
          inTotalsMap.set(info.id, {
            id: info.id,
            name: info.name,
            urduName: info.urduName,
            color: info.color,
            kind: labelsMap[info.id]?.kind ?? 'in',
            total: roundMoney(amt),
            count: 1,
            isHistorical: info.isArchivedOrDeleted,
          });
        }
      }
    } else if (e.type === 'out') {
      if (e.wallet === 'dakhal') dakhalOut += amt;
      else accountOut += amt;

      const info = getEntryDisplayLabel(e, labelsMap);
      const prev = outTotalsMap.get(info.id);
      if (prev) {
        prev.total = roundMoney(prev.total + amt);
        prev.count += 1;
      } else {
        outTotalsMap.set(info.id, {
          id: info.id,
          name: info.name,
          urduName: info.urduName,
          color: info.color,
          kind: labelsMap[info.id]?.kind ?? 'out',
          total: roundMoney(amt),
          count: 1,
          isHistorical: info.isArchivedOrDeleted,
        });
      }
    } else if (e.type === 'transfer') {
      transferTotal += amt;
    }
  }

  const labelBreakdown = Array.from(outTotalsMap.values()).sort((a, b) => b.total - a.total);
  const inLabelBreakdown = Array.from(inTotalsMap.values()).sort((a, b) => b.total - a.total);

  const hasLabelFilter = selectedLabelIds.length > 0;
  const labelSet = new Set(selectedLabelIds);
  const filteredEntries = hasLabelFilter
    ? walletEntries.filter((e) => {
        if (e.type === 'transfer') return false;
        if (e.type === 'in' && !e.labelId && !e.labelSnapshot) return false;
        const info = getEntryDisplayLabel(e, labelsMap);
        return labelSet.has(info.id);
      })
    : walletEntries;

  const selectedLabelTotal = hasLabelFilter
    ? roundMoney(filteredEntries.reduce((sum, e) => sum + (Number(e.amount) || 0), 0))
    : 0;

  const activeDatesSet = new Set<string>();
  for (const e of allRangeEntries) activeDatesSet.add(e.date);
  for (const d of Object.keys(dailyRecords)) {
    if (d >= safeStart && d <= safeEnd) activeDatesSet.add(d);
  }
  const activeDates = Array.from(activeDatesSet).sort((a, b) => (a < b ? 1 : -1));
  const dailySnapshots = activeDates.map((d) => computeDaySnapshot(d, allEntries, dailyRecords));
  const mismatchDates = dailySnapshots
    .filter((s) => s.isClosed && s.mismatchStatus !== 'matched' && s.mismatchStatus !== 'open')
    .map((s) => s.date);

  const totalIn = roundMoney(dakhalIn + accountIn);
  const totalOut = roundMoney(dakhalOut + accountOut);

  return {
    entries: filteredEntries,
    allRangeEntries,
    dakhalIn: roundMoney(dakhalIn),
    accountIn: roundMoney(accountIn),
    totalIn,
    dakhalOut: roundMoney(dakhalOut),
    accountOut: roundMoney(accountOut),
    totalOut,
    netChange: roundMoney(totalIn - totalOut),
    transferTotal: roundMoney(transferTotal),
    selectedLabelTotal,
    selectedLabelCount: hasLabelFilter ? filteredEntries.length : 0,
    labelBreakdown,
    inLabelBreakdown,
    mismatchDates,
    dailySnapshots,
  };
}

export function getLabelKeyForEntry(
  entry: TransactionEntry,
  labelsMap: Record<string, CustomLabel>
): string {
  return getEntryDisplayLabel(entry, labelsMap).id;
}
