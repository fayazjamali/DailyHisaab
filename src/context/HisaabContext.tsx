import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  BackupPayload,
  CustomLabel,
  DailyRecord,
  DaySnapshot,
  EditAuditItem,
  EntryType,
  NavTab,
  OpeningAdjustment,
  TransactionEntry,
  WalletType,
} from '../types';
import {
  dbDeleteEntry,
  dbDeleteLabel,
  dbPutDailyRecord,
  dbPutEntriesBulk,
  dbPutEntry,
  dbPutLabel,
  dbReplaceAll,
  dbResetAll,
  dbSetMeta,
  loadDatabase,
} from '../db/indexedDb';
import { computeDaySnapshot, getEntryDisplayLabel, roundMoney } from '../utils/calculations';
import {
  downloadFile,
  escapeCsvCell,
  formatPKR,
  generateId,
  getTodayISO,
  toTimestamp,
} from '../utils/format';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'info' | 'danger';
}

export interface SaveEntryInput {
  id?: string;
  type: EntryType;
  amount: number;
  wallet: WalletType;
  toWallet?: WalletType;
  labelId?: string | null;
  description: string;
  date: string;
  time: string;
  editNote?: string;
}

interface HisaabContextValue {
  ready: boolean;
  entries: TransactionEntry[];
  dailyRecords: Record<string, DailyRecord>;
  labels: CustomLabel[];
  labelsMap: Record<string, CustomLabel>;
  activeLabels: CustomLabel[];
  lastBackupAt: string | null;

  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  jumpToCloseDate: (date: string) => void;
  jumpToHomeDate: (date: string) => void;
  openSettingsLabels: () => void;
  labelManagerSignal: number;

  // Modals
  entryModalOpen: boolean;
  editingEntry: TransactionEntry | null;
  entryDefaultType: EntryType;
  openNewEntryModal: (type?: EntryType, dateOverride?: string) => void;
  openEditEntryModal: (entry: TransactionEntry) => void;
  closeEntryModal: () => void;

  openingAdjustDate: string | null;
  openOpeningAdjustModal: (date: string) => void;
  closeOpeningAdjustModal: () => void;

  // Toast
  toast: ToastMessage | null;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: () => void;

  // Actions
  getDaySnapshot: (date: string) => DaySnapshot;
  saveEntry: (input: SaveEntryInput) => Promise<void>;
  deleteEntry: (entry: TransactionEntry, reason?: string) => Promise<void>;
  confirmOpening: (date: string) => Promise<void>;
  adjustOpening: (date: string, dakhal: number, account: number, note: string) => Promise<void>;
  closeDay: (date: string, actualDakhal: number, actualAccount: number, note?: string) => Promise<void>;
  createLabel: (name: string, color: string) => Promise<CustomLabel>;
  updateLabel: (id: string, name: string, color: string) => Promise<void>;
  toggleArchiveLabel: (id: string) => Promise<void>;
  deleteLabel: (id: string) => Promise<void>;
  exportBackupJson: () => Promise<void>;
  exportTransactionsCsv: (rows: TransactionEntry[], filenameSuffix?: string) => void;
  importBackupJson: (payload: BackupPayload) => Promise<void>;
  resetAllData: () => Promise<void>;
  entryDateOverride: string | null;
}

const HisaabContext = createContext<HisaabContextValue | null>(null);

export const HisaabProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [entries, setEntries] = useState<TransactionEntry[]>([]);
  const [dailyRecords, setDailyRecords] = useState<Record<string, DailyRecord>>({});
  const [labels, setLabels] = useState<CustomLabel[]>([]);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayISO());
  const [labelManagerSignal, setLabelManagerSignal] = useState(0);

  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<TransactionEntry | null>(null);
  const [entryDefaultType, setEntryDefaultType] = useState<EntryType>('out');
  const [entryDateOverride, setEntryDateOverride] = useState<string | null>(null);

  const [openingAdjustDate, setOpeningAdjustDate] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = generateId('toast');
    setToast({ id, text, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 2800);
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    let mounted = true;
    loadDatabase()
      .then((db) => {
        if (!mounted) return;
        setEntries(db.entries);
        setDailyRecords(db.dailyRecords);
        setLabels(db.labels);
        setLastBackupAt(db.lastBackupAt);
        setReady(true);
      })
      .catch(() => {
        if (!mounted) return;
        setReady(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const labelsMap = useMemo(() => {
    const map: Record<string, CustomLabel> = {};
    for (const lbl of labels) map[lbl.id] = lbl;
    return map;
  }, [labels]);

  const activeLabels = useMemo(
    () =>
      labels
        .filter((l) => !l.archived)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
    [labels]
  );

  const getDaySnapshot = useCallback(
    (date: string) => computeDaySnapshot(date, entries, dailyRecords),
    [entries, dailyRecords]
  );

  const openNewEntryModal = useCallback((type: EntryType = 'out', dateOverride?: string) => {
    setEditingEntry(null);
    setEntryDefaultType(type);
    setEntryDateOverride(dateOverride ?? null);
    setEntryModalOpen(true);
  }, []);

  const openEditEntryModal = useCallback((entry: TransactionEntry) => {
    setEditingEntry(entry);
    setEntryDefaultType(entry.type);
    setEntryDateOverride(null);
    setEntryModalOpen(true);
  }, []);

  const closeEntryModal = useCallback(() => {
    setEntryModalOpen(false);
    setEditingEntry(null);
    setEntryDateOverride(null);
  }, []);

  const openOpeningAdjustModal = useCallback((date: string) => {
    setOpeningAdjustDate(date);
  }, []);

  const closeOpeningAdjustModal = useCallback(() => {
    setOpeningAdjustDate(null);
  }, []);

  const jumpToCloseDate = useCallback((date: string) => {
    setSelectedDate(date);
    setActiveTab('close');
  }, []);

  const jumpToHomeDate = useCallback((date: string) => {
    setSelectedDate(date);
    setActiveTab('home');
  }, []);

  const openSettingsLabels = useCallback(() => {
    setActiveTab('settings');
    setLabelManagerSignal((n) => n + 1);
  }, []);

  const markClosedDayModified = useCallback(
    async (date: string) => {
      const rec = dailyRecords[date];
      if (!rec || !rec.isClosed || !rec.closing) return;
      const updatedRec: DailyRecord = {
        ...rec,
        closing: {
          ...rec.closing,
          lastModifiedAfterCloseAt: new Date().toISOString(),
        },
        updatedAt: new Date().toISOString(),
      };
      await dbPutDailyRecord(updatedRec);
      setDailyRecords((prev) => ({ ...prev, [date]: updatedRec }));
    },
    [dailyRecords]
  );

  const saveEntry = useCallback(
    async (input: SaveEntryInput) => {
      const nowIso = new Date().toISOString();
      const amount = roundMoney(input.amount);
      const labelObj = input.type === 'out' && input.labelId ? labelsMap[input.labelId] : null;
      const existing = input.id ? entries.find((e) => e.id === input.id) : undefined;
      const isDateClosed = Boolean(dailyRecords[input.date]?.isClosed);
      const wasOldDateClosed = existing ? Boolean(dailyRecords[existing.date]?.isClosed) : false;

      let editHistory: EditAuditItem[] = existing?.editHistory ? [...existing.editHistory] : [];
      if (existing) {
        const changes: string[] = [];
        if (existing.type !== input.type) changes.push(`Type ${existing.type} → ${input.type}`);
        if (existing.amount !== amount) changes.push(`${formatPKR(existing.amount)} → ${formatPKR(amount)}`);
        if (existing.wallet !== input.wallet) changes.push(`Wallet ${existing.wallet} → ${input.wallet}`);
        if (existing.type === 'transfer' && existing.toWallet !== input.toWallet) {
          changes.push(`To ${existing.toWallet} → ${input.toWallet}`);
        }
        if (existing.labelId !== (labelObj?.id ?? null)) {
          changes.push(`Label ${existing.labelSnapshot || 'None'} → ${labelObj?.name || 'Uncategorized'}`);
        }
        if (existing.date !== input.date || existing.time !== input.time) {
          changes.push(`${existing.date} ${existing.time} → ${input.date} ${input.time}`);
        }
        if (existing.description.trim() !== input.description.trim()) {
          changes.push('Description updated');
        }
        editHistory.push({
          editedAt: nowIso,
          note: input.editNote?.trim() || (isDateClosed || wasOldDateClosed ? 'Audited edit after close' : 'Entry updated'),
          summary: changes.length > 0 ? changes.join(' · ') : 'Details confirmed',
        });
      }

      const record: TransactionEntry = {
        id: existing?.id || generateId('ent'),
        type: input.type,
        amount,
        wallet: input.wallet,
        toWallet: input.type === 'transfer' ? (input.toWallet ?? (input.wallet === 'dakhal' ? 'account' : 'dakhal')) : undefined,
        labelId: input.type === 'out' ? (labelObj?.id ?? null) : null,
        labelSnapshot:
          input.type === 'out'
            ? (labelObj?.name ??
              (existing && existing.labelId === null && !input.labelId
                ? existing.labelSnapshot ?? null
                : input.labelId
                  ? existing?.labelSnapshot ?? null
                  : null))
            : null,
        labelColorSnapshot:
          input.type === 'out'
            ? (labelObj?.color ??
              (existing && existing.labelId === null && !input.labelId
                ? existing.labelColorSnapshot ?? null
                : input.labelId
                  ? existing?.labelColorSnapshot ?? null
                  : null))
            : null,
        description: input.description.trim(),
        date: input.date,
        time: input.time,
        timestamp: toTimestamp(input.date, input.time),
        createdAt: existing?.createdAt || nowIso,
        updatedAt: existing ? nowIso : undefined,
        editedAfterClose: existing?.editedAfterClose || isDateClosed || wasOldDateClosed ? true : false,
        editHistory: editHistory.length > 0 ? editHistory : undefined,
      };

      await dbPutEntry(record);
      setEntries((prev) => {
        const next = existing ? prev.map((e) => (e.id === record.id ? record : e)) : [record, ...prev];
        return next.sort((a, b) => b.timestamp - a.timestamp);
      });

      if (isDateClosed) await markClosedDayModified(input.date);
      if (existing && wasOldDateClosed && existing.date !== input.date) {
        await markClosedDayModified(existing.date);
      }

      if (existing) {
        showToast(isDateClosed || wasOldDateClosed ? 'Saved & logged to audit trail' : 'Entry updated');
      } else {
        const msg =
          input.type === 'in'
            ? `Added ${formatPKR(amount)} to ${input.wallet === 'dakhal' ? 'Dakhal' : 'Account'}`
            : input.type === 'out'
              ? `Recorded ${formatPKR(amount)} out from ${input.wallet === 'dakhal' ? 'Dakhal' : 'Account'}`
              : `Transferred ${formatPKR(amount)}`;
        showToast(isDateClosed ? `${msg} (post-close audited)` : msg);
      }
    },
    [dailyRecords, entries, labelsMap, markClosedDayModified, showToast]
  );

  const deleteEntry = useCallback(
    async (entry: TransactionEntry) => {
      await dbDeleteEntry(entry.id);
      setEntries((prev) => prev.filter((e) => e.id !== entry.id));
      if (dailyRecords[entry.date]?.isClosed) {
        await markClosedDayModified(entry.date);
        showToast('Entry deleted — closed day marked for re-check', 'danger');
      } else {
        showToast('Entry deleted', 'info');
      }
    },
    [dailyRecords, markClosedDayModified, showToast]
  );

  const confirmOpening = useCallback(
    async (date: string) => {
      const snap = computeDaySnapshot(date, entries, dailyRecords);
      const existing = dailyRecords[date];
      const nowIso = new Date().toISOString();
      const record: DailyRecord = {
        date,
        openingDakhal: snap.opening.dakhal,
        openingAccount: snap.opening.account,
        openingConfirmed: true,
        openingSourceDate: snap.opening.sourceDate,
        openingSourceType: snap.opening.sourceType,
        openingAdjustmentHistory: existing?.openingAdjustmentHistory ?? [],
        closing: existing?.closing ?? null,
        isClosed: existing?.isClosed ?? false,
        updatedAt: nowIso,
      };
      await dbPutDailyRecord(record);
      setDailyRecords((prev) => ({ ...prev, [date]: record }));
      showToast('Opening balances confirmed');
    },
    [dailyRecords, entries, showToast]
  );

  const adjustOpening = useCallback(
    async (date: string, dakhal: number, account: number, note: string) => {
      const snap = computeDaySnapshot(date, entries, dailyRecords);
      const existing = dailyRecords[date];
      const nowIso = new Date().toISOString();
      const adjustment: OpeningAdjustment = {
        previousDakhal: snap.opening.dakhal,
        previousAccount: snap.opening.account,
        newDakhal: roundMoney(dakhal),
        newAccount: roundMoney(account),
        note: note.trim() || 'Manual opening adjustment',
        adjustedAt: nowIso,
      };
      const record: DailyRecord = {
        date,
        openingDakhal: roundMoney(dakhal),
        openingAccount: roundMoney(account),
        openingConfirmed: true,
        openingSourceDate: snap.opening.sourceDate,
        openingSourceType: 'manual',
        openingAdjustmentHistory: [...(existing?.openingAdjustmentHistory ?? []), adjustment],
        closing: existing?.closing
          ? { ...existing.closing, lastModifiedAfterCloseAt: nowIso }
          : null,
        isClosed: existing?.isClosed ?? false,
        updatedAt: nowIso,
      };
      await dbPutDailyRecord(record);
      setDailyRecords((prev) => ({ ...prev, [date]: record }));
      showToast('Opening balance adjusted & logged');
    },
    [dailyRecords, entries, showToast]
  );

  const closeDay = useCallback(
    async (date: string, actualDakhal: number, actualAccount: number, note?: string) => {
      const snap = computeDaySnapshot(date, entries, dailyRecords);
      const existing = dailyRecords[date];
      const nowIso = new Date().toISOString();
      const cleanActualD = roundMoney(actualDakhal);
      const cleanActualA = roundMoney(actualAccount);
      const record: DailyRecord = {
        date,
        openingDakhal: snap.opening.dakhal,
        openingAccount: snap.opening.account,
        openingConfirmed: true,
        openingSourceDate: snap.opening.sourceDate,
        openingSourceType: existing?.openingSourceType ?? snap.opening.sourceType,
        openingAdjustmentHistory: existing?.openingAdjustmentHistory ?? [],
        closing: {
          actualDakhal: cleanActualD,
          actualAccount: cleanActualA,
          expectedDakhalAtClose: snap.expectedDakhal,
          expectedAccountAtClose: snap.expectedAccount,
          diffDakhalAtClose: roundMoney(cleanActualD - snap.expectedDakhal),
          diffAccountAtClose: roundMoney(cleanActualA - snap.expectedAccount),
          closedAt: nowIso,
          note: note?.trim() || undefined,
          revisionCount: (existing?.closing?.revisionCount ?? 0) + 1,
          lastModifiedAfterCloseAt: undefined,
        },
        isClosed: true,
        updatedAt: nowIso,
      };
      await dbPutDailyRecord(record);
      setDailyRecords((prev) => ({ ...prev, [date]: record }));
      const diffD = roundMoney(cleanActualD - snap.expectedDakhal);
      const diffA = roundMoney(cleanActualA - snap.expectedAccount);
      showToast(
        diffD === 0 && diffA === 0
          ? 'Day closed — All balanced!'
          : 'Day closed & locked with variance recorded',
        diffD === 0 && diffA === 0 ? 'success' : 'info'
      );
    },
    [dailyRecords, entries, showToast]
  );

  const createLabel = useCallback(
    async (name: string, color: string): Promise<CustomLabel> => {
      const trimmed = name.trim();
      const nowIso = new Date().toISOString();
      const newLabel: CustomLabel = {
        id: generateId('lbl'),
        name: trimmed,
        color,
        archived: false,
        sortOrder: labels.length,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await dbPutLabel(newLabel);
      setLabels((prev) => [...prev, newLabel]);
      showToast(`Label "${trimmed}" saved`);
      return newLabel;
    },
    [labels.length, showToast]
  );

  const updateLabel = useCallback(
    async (id: string, name: string, color: string) => {
      const existing = labelsMap[id];
      if (!existing) return;
      const trimmed = name.trim();
      const nowIso = new Date().toISOString();
      const updated: CustomLabel = {
        ...existing,
        name: trimmed,
        color,
        updatedAt: nowIso,
      };
      await dbPutLabel(updated);
      setLabels((prev) => prev.map((l) => (l.id === id ? updated : l)));

      // Keep labelSnapshot synced on existing transactions for historical export accuracy
      const impacted = entries.filter((e) => e.labelId === id);
      if (impacted.length > 0) {
        const synced = impacted.map((e) => ({
          ...e,
          labelSnapshot: trimmed,
          labelColorSnapshot: color,
        }));
        await dbPutEntriesBulk(synced);
        const syncedMap = new Map(synced.map((e) => [e.id, e]));
        setEntries((prev) => prev.map((e) => syncedMap.get(e.id) ?? e));
      }

      showToast(`Updated "${trimmed}"`);
    },
    [entries, labelsMap, showToast]
  );

  const toggleArchiveLabel = useCallback(
    async (id: string) => {
      const existing = labelsMap[id];
      if (!existing) return;
      const updated: CustomLabel = {
        ...existing,
        archived: !existing.archived,
        updatedAt: new Date().toISOString(),
      };
      await dbPutLabel(updated);
      setLabels((prev) => prev.map((l) => (l.id === id ? updated : l)));
      showToast(updated.archived ? `"${updated.name}" archived` : `"${updated.name}" restored`, 'info');
    },
    [labelsMap, showToast]
  );

  const deleteLabel = useCallback(
    async (id: string) => {
      const existing = labelsMap[id];
      if (!existing) return;

      // Preserve historical label name on past transactions so deleting never loses history
      const impacted = entries.filter((e) => e.labelId === id);
      if (impacted.length > 0) {
        const updatedEntries = impacted.map((e) => ({
          ...e,
          labelId: null,
          labelSnapshot: existing.name,
          labelColorSnapshot: existing.color,
        }));
        await dbPutEntriesBulk(updatedEntries);
        const map = new Map(updatedEntries.map((e) => [e.id, e]));
        setEntries((prev) => prev.map((e) => map.get(e.id) ?? e));
      }

      await dbDeleteLabel(id);
      setLabels((prev) => prev.filter((l) => l.id !== id));
      showToast(`Deleted "${existing.name}" (past records preserved)`, 'info');
    },
    [entries, labelsMap, showToast]
  );

  const exportBackupJson = useCallback(async () => {
    const nowIso = new Date().toISOString();
    const payload: BackupPayload = {
      app: 'DailyHisaab',
      schemaVersion: 1,
      exportedAt: nowIso,
      poweredBy: 'Fayaz Jamali',
      data: {
        entries,
        dailyRecords: Object.values(dailyRecords),
        labels,
        lastBackupAt: nowIso,
      },
    };
    const filename = `DailyHisaab-backup-${getTodayISO()}.json`;
    downloadFile(JSON.stringify(payload, null, 2), filename, 'application/json');
    await dbSetMeta('lastBackupAt', nowIso);
    setLastBackupAt(nowIso);
    showToast('Backup JSON exported');
  }, [dailyRecords, entries, labels, showToast]);

  const exportTransactionsCsv = useCallback(
    (rows: TransactionEntry[], filenameSuffix?: string) => {
      const headers = [
        'Date',
        'Time',
        'Type',
        'Wallet',
        'To Wallet',
        'Amount (PKR)',
        'Label',
        'Description',
        'Edited',
        'Edit Count',
      ];
      const sorted = [...rows].sort((a, b) => b.timestamp - a.timestamp);
      const lines = [headers.join(',')];
      for (const e of sorted) {
        const lbl = e.type === 'out' ? getEntryDisplayLabel(e, labelsMap).name : '';
        lines.push(
          [
            escapeCsvCell(e.date),
            escapeCsvCell(e.time),
            escapeCsvCell(e.type === 'in' ? 'Money In' : e.type === 'out' ? 'Money Out' : 'Transfer'),
            escapeCsvCell(e.wallet === 'dakhal' ? 'Dakhal' : 'Account'),
            escapeCsvCell(e.toWallet ? (e.toWallet === 'dakhal' ? 'Dakhal' : 'Account') : ''),
            escapeCsvCell(e.amount),
            escapeCsvCell(lbl),
            escapeCsvCell(e.description),
            escapeCsvCell(e.editHistory && e.editHistory.length > 0 ? 'Yes' : 'No'),
            escapeCsvCell(e.editHistory?.length ?? 0),
          ].join(',')
        );
      }
      const suffix = filenameSuffix ? `-${filenameSuffix}` : `-${getTodayISO()}`;
      downloadFile(lines.join('\n'), `DailyHisaab-entries${suffix}.csv`, 'text/csv;charset=utf-8;');
      showToast(`Exported ${sorted.length} entries to CSV`);
    },
    [labelsMap, showToast]
  );

  const importBackupJson = useCallback(
    async (payload: BackupPayload) => {
      const next = await dbReplaceAll(payload.data);
      setEntries(next.entries);
      setDailyRecords(next.dailyRecords);
      setLabels(next.labels);
      setLastBackupAt(next.lastBackupAt);
      showToast(`Restored ${next.entries.length} entries & ${next.labels.length} labels`);
    },
    [showToast]
  );

  const resetAllData = useCallback(async () => {
    const next = await dbResetAll();
    setEntries(next.entries);
    setDailyRecords(next.dailyRecords);
    setLabels(next.labels);
    setLastBackupAt(null);
    setSelectedDate(getTodayISO());
    showToast('All local data reset', 'info');
  }, [showToast]);

  const value: HisaabContextValue = {
    ready,
    entries,
    dailyRecords,
    labels,
    labelsMap,
    activeLabels,
    lastBackupAt,
    activeTab,
    setActiveTab,
    selectedDate,
    setSelectedDate,
    jumpToCloseDate,
    jumpToHomeDate,
    openSettingsLabels,
    labelManagerSignal,
    entryModalOpen,
    editingEntry,
    entryDefaultType,
    openNewEntryModal,
    openEditEntryModal,
    closeEntryModal,
    openingAdjustDate,
    openOpeningAdjustModal,
    closeOpeningAdjustModal,
    toast,
    showToast,
    dismissToast,
    getDaySnapshot,
    saveEntry,
    deleteEntry,
    confirmOpening,
    adjustOpening,
    closeDay,
    createLabel,
    updateLabel,
    toggleArchiveLabel,
    deleteLabel,
    exportBackupJson,
    exportTransactionsCsv,
    importBackupJson,
    resetAllData,
    entryDateOverride,
  };

  return <HisaabContext.Provider value={value}>{children}</HisaabContext.Provider>;
};

export function useHisaab(): HisaabContextValue {
  const ctx = useContext(HisaabContext);
  if (!ctx) throw new Error('useHisaab must be used within HisaabProvider');
  return ctx;
}
