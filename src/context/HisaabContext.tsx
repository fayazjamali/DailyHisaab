import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  AppLanguage,
  BackupPayload,
  CustomLabel,
  DailyRecord,
  DaySnapshot,
  EditAuditItem,
  EntryType,
  ExportReceipt,
  NavTab,
  OpeningAdjustment,
  TransactionEntry,
  WalletFilter,
  WalletType,
  WhatsAppContact,
  WhatsAppReportPayload,
} from '../types';
import {
  dbDeleteContact,
  dbDeleteEntry,
  dbDeleteLabel,
  dbPutContact,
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
  copyTextSafely,
  downloadFile,
  escapeCsvCell,
  formatPKR,
  generateId,
  getByteSize,
  getTodayISO,
  shareFileOrDownload,
  toTimestamp,
} from '../utils/format';
import { getStrings, UIStrings } from '../utils/i18n';
import { normalizeWhatsAppPhone } from '../utils/whatsapp';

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
  language: AppLanguage;
  t: UIStrings;
  setLanguage: (lang: AppLanguage) => Promise<void>;

  entries: TransactionEntry[];
  dailyRecords: Record<string, DailyRecord>;
  labels: CustomLabel[];
  labelsMap: Record<string, CustomLabel>;
  activeLabels: CustomLabel[];
  whatsappContacts: WhatsAppContact[];
  lastBackupAt: string | null;

  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  jumpToCloseDate: (date: string) => void;
  jumpToHomeDate: (date: string) => void;
  openSettingsLabels: () => void;
  openSettingsWhatsApp: () => void;
  labelManagerSignal: number;
  whatsappSectionSignal: number;

  // Entry Modal
  entryModalOpen: boolean;
  editingEntry: TransactionEntry | null;
  entryDefaultType: EntryType;
  entryDateOverride: string | null;
  openNewEntryModal: (type?: EntryType, dateOverride?: string) => void;
  openEditEntryModal: (entry: TransactionEntry) => void;
  closeEntryModal: () => void;

  // Opening Adjust Modal
  openingAdjustDate: string | null;
  openOpeningAdjustModal: (date: string) => void;
  closeOpeningAdjustModal: () => void;

  // WhatsApp Report Sheet
  reportPayload: WhatsAppReportPayload | null;
  openDayReport: (date: string) => void;
  openRangeReport: (startDate: string, endDate: string, walletFilter: WalletFilter) => void;
  closeReportModal: () => void;

  // Export Receipt Modal (tells user exact file name & storage location!)
  exportReceipt: ExportReceipt | null;
  clearExportReceipt: () => void;

  // Toast
  toast: ToastMessage | null;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: () => void;

  // Actions
  getDaySnapshot: (date: string) => DaySnapshot;
  saveEntry: (input: SaveEntryInput) => Promise<void>;
  deleteEntry: (entry: TransactionEntry) => Promise<void>;
  confirmOpening: (date: string) => Promise<void>;
  adjustOpening: (date: string, dakhal: number, account: number, note: string) => Promise<void>;
  closeDay: (date: string, actualDakhal: number, actualAccount: number, note?: string) => Promise<void>;
  createLabel: (name: string, color: string, urduName?: string, kind?: 'in' | 'out' | 'both') => Promise<CustomLabel>;
  updateLabel: (id: string, name: string, color: string, urduName?: string, kind?: 'in' | 'out' | 'both') => Promise<void>;
  toggleArchiveLabel: (id: string) => Promise<void>;
  deleteLabel: (id: string) => Promise<void>;
  addWhatsAppContact: (name: string, rawPhone: string) => Promise<WhatsAppContact | null>;
  deleteWhatsAppContact: (id: string) => Promise<void>;
  exportBackupJson: (mode?: 'download' | 'share' | 'copy') => Promise<void>;
  exportTransactionsCsv: (rows: TransactionEntry[], filenameSuffix?: string) => void;
  importBackupJson: (payload: BackupPayload) => Promise<void>;
  resetAllData: () => Promise<void>;
}

const HisaabContext = createContext<HisaabContextValue | null>(null);

export const HisaabProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [language, setLanguageState] = useState<AppLanguage>('en');
  const [entries, setEntries] = useState<TransactionEntry[]>([]);
  const [dailyRecords, setDailyRecords] = useState<Record<string, DailyRecord>>({});
  const [labels, setLabels] = useState<CustomLabel[]>([]);
  const [whatsappContacts, setWhatsappContacts] = useState<WhatsAppContact[]>([]);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayISO());
  const [labelManagerSignal, setLabelManagerSignal] = useState(0);
  const [whatsappSectionSignal, setWhatsappSectionSignal] = useState(0);

  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<TransactionEntry | null>(null);
  const [entryDefaultType, setEntryDefaultType] = useState<EntryType>('out');
  const [entryDateOverride, setEntryDateOverride] = useState<string | null>(null);

  const [openingAdjustDate, setOpeningAdjustDate] = useState<string | null>(null);
  const [reportPayload, setReportPayload] = useState<WhatsAppReportPayload | null>(null);
  const [exportReceipt, setExportReceipt] = useState<ExportReceipt | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const t = useMemo(() => getStrings(language), [language]);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = generateId('toast');
    setToast({ id, text, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 2600);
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
        setWhatsappContacts(db.whatsappContacts);
        setLanguageState(db.language);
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

  const setLanguage = useCallback(
    async (lang: AppLanguage) => {
      setLanguageState(lang);
      await dbSetMeta('language', lang);
      showToast(lang === 'ur_roman' ? 'Zuban: Roman Urdu set ho gayi' : 'Language set to English', 'info');
    },
    [showToast]
  );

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

  const openDayReport = useCallback(
    (date: string) => {
      setReportPayload({
        mode: 'day',
        title: language === 'ur_roman' ? 'Rozana WhatsApp Report' : 'Daily WhatsApp Report',
        dayDate: date,
      });
    },
    [language]
  );

  const openRangeReport = useCallback(
    (startDate: string, endDate: string, walletFilter: WalletFilter) => {
      setReportPayload({
        mode: 'range',
        title: language === 'ur_roman' ? 'Record WhatsApp Report' : 'Period WhatsApp Report',
        startDate,
        endDate,
        walletFilter,
      });
    },
    [language]
  );

  const closeReportModal = useCallback(() => setReportPayload(null), []);
  const clearExportReceipt = useCallback(() => setExportReceipt(null), []);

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

  const openSettingsWhatsApp = useCallback(() => {
    setActiveTab('settings');
    setWhatsappSectionSignal((n) => n + 1);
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
      const supportsLabel = input.type !== 'transfer';
      const labelObj = supportsLabel && input.labelId ? labelsMap[input.labelId] : null;
      const existing = input.id ? entries.find((e) => e.id === input.id) : undefined;
      const isDateClosed = Boolean(dailyRecords[input.date]?.isClosed);
      const wasOldDateClosed = existing ? Boolean(dailyRecords[existing.date]?.isClosed) : false;

      const editHistory: EditAuditItem[] = existing?.editHistory ? [...existing.editHistory] : [];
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
          changes.push('Note updated');
        }
        editHistory.push({
          editedAt: nowIso,
          note: input.editNote?.trim() || (isDateClosed || wasOldDateClosed ? 'Audited edit after close' : 'Entry updated'),
          summary: changes.length > 0 ? changes.join(' · ') : 'Details confirmed',
        });
      }

      const keepDeletedSnapshot = Boolean(existing && existing.labelId === null && !input.labelId);
      const record: TransactionEntry = {
        id: existing?.id || generateId('ent'),
        type: input.type,
        amount,
        wallet: input.wallet,
        toWallet:
          input.type === 'transfer'
            ? input.toWallet ?? (input.wallet === 'dakhal' ? 'account' : 'dakhal')
            : undefined,
        labelId: supportsLabel ? (labelObj?.id ?? null) : null,
        labelSnapshot:
          supportsLabel
            ? labelObj?.name ?? (keepDeletedSnapshot ? existing?.labelSnapshot ?? null : input.labelId ? existing?.labelSnapshot ?? null : null)
            : null,
        labelUrduSnapshot:
          supportsLabel
            ? labelObj?.urduName ?? (keepDeletedSnapshot ? existing?.labelUrduSnapshot ?? null : input.labelId ? existing?.labelUrduSnapshot ?? null : null)
            : null,
        labelColorSnapshot:
          supportsLabel
            ? labelObj?.color ?? (keepDeletedSnapshot ? existing?.labelColorSnapshot ?? null : input.labelId ? existing?.labelColorSnapshot ?? null : null)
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
        showToast(language === 'ur_roman' ? 'Entry update ho gayi' : 'Entry updated');
      } else {
        const wText = input.wallet === 'dakhal' ? 'Dakhal' : 'Account';
        const msg =
          language === 'ur_roman'
            ? input.type === 'in'
              ? `${formatPKR(amount)} ${wText} mein aaya`
              : input.type === 'out'
                ? `${formatPKR(amount)} ${wText} se gaya`
                : `${formatPKR(amount)} transfer hua`
            : input.type === 'in'
              ? `Added ${formatPKR(amount)} to ${wText}`
              : input.type === 'out'
                ? `Saved ${formatPKR(amount)} out from ${wText}`
                : `Transferred ${formatPKR(amount)}`;
        showToast(msg);
      }
    },
    [dailyRecords, entries, labelsMap, language, markClosedDayModified, showToast]
  );

  const deleteEntry = useCallback(
    async (entry: TransactionEntry) => {
      await dbDeleteEntry(entry.id);
      setEntries((prev) => prev.filter((e) => e.id !== entry.id));
      if (dailyRecords[entry.date]?.isClosed) {
        await markClosedDayModified(entry.date);
        showToast(
          language === 'ur_roman'
            ? 'Delete hui — din dobara check karein'
            : 'Deleted — re-check closed day',
          'danger'
        );
      } else {
        showToast(language === 'ur_roman' ? 'Entry delete ho gayi' : 'Entry deleted', 'info');
      }
    },
    [dailyRecords, language, markClosedDayModified, showToast]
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
      showToast(language === 'ur_roman' ? 'Opening confirm ho gaya' : 'Opening confirmed');
    },
    [dailyRecords, entries, language, showToast]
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
        closing: existing?.closing ? { ...existing.closing, lastModifiedAfterCloseAt: nowIso } : null,
        isClosed: existing?.isClosed ?? false,
        updatedAt: nowIso,
      };
      await dbPutDailyRecord(record);
      setDailyRecords((prev) => ({ ...prev, [date]: record }));
      showToast(language === 'ur_roman' ? 'Opening tabdeel ho gaya' : 'Opening updated');
    },
    [dailyRecords, entries, language, showToast]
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
          ? language === 'ur_roman'
            ? 'Din band — Sab barabar!'
            : 'Day closed — All balanced!'
          : language === 'ur_roman'
            ? 'Din band — Farq note ho gaya'
            : 'Day closed with variance noted',
        diffD === 0 && diffA === 0 ? 'success' : 'info'
      );
    },
    [dailyRecords, entries, language, showToast]
  );

  const createLabel = useCallback(
    async (
      name: string,
      color: string,
      urduName?: string,
      kind: 'in' | 'out' | 'both' = 'out'
    ): Promise<CustomLabel> => {
      const trimmed = name.trim();
      const nowIso = new Date().toISOString();
      const newLabel: CustomLabel = {
        id: generateId('lbl'),
        name: trimmed,
        urduName: urduName?.trim() || undefined,
        color,
        kind,
        archived: false,
        sortOrder: labels.length,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await dbPutLabel(newLabel);
      setLabels((prev) => [...prev, newLabel]);
      showToast(language === 'ur_roman' ? `Label "${trimmed}" save ho gaya` : `Label "${trimmed}" saved`);
      return newLabel;
    },
    [labels.length, language, showToast]
  );

  const updateLabel = useCallback(
    async (
      id: string,
      name: string,
      color: string,
      urduName?: string,
      kind?: 'in' | 'out' | 'both'
    ) => {
      const existing = labelsMap[id];
      if (!existing) return;
      const trimmed = name.trim();
      const cleanUrdu = urduName?.trim() || undefined;
      const nowIso = new Date().toISOString();
      const updated: CustomLabel = {
        ...existing,
        name: trimmed,
        urduName: cleanUrdu,
        color,
        kind: kind ?? existing.kind ?? 'out',
        updatedAt: nowIso,
      };
      await dbPutLabel(updated);
      setLabels((prev) => prev.map((l) => (l.id === id ? updated : l)));

      const impacted = entries.filter((e) => e.labelId === id);
      if (impacted.length > 0) {
        const synced = impacted.map((e) => ({
          ...e,
          labelSnapshot: trimmed,
          labelUrduSnapshot: cleanUrdu ?? null,
          labelColorSnapshot: color,
        }));
        await dbPutEntriesBulk(synced);
        const syncedMap = new Map(synced.map((e) => [e.id, e]));
        setEntries((prev) => prev.map((e) => syncedMap.get(e.id) ?? e));
      }

      showToast(language === 'ur_roman' ? `"${trimmed}" update ho gaya` : `Updated "${trimmed}"`);
    },
    [entries, labelsMap, language, showToast]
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
      const impacted = entries.filter((e) => e.labelId === id);
      if (impacted.length > 0) {
        const updatedEntries = impacted.map((e) => ({
          ...e,
          labelId: null,
          labelSnapshot: existing.name,
          labelUrduSnapshot: existing.urduName ?? null,
          labelColorSnapshot: existing.color,
        }));
        await dbPutEntriesBulk(updatedEntries);
        const map = new Map(updatedEntries.map((e) => [e.id, e]));
        setEntries((prev) => prev.map((e) => map.get(e.id) ?? e));
      }
      await dbDeleteLabel(id);
      setLabels((prev) => prev.filter((l) => l.id !== id));
      showToast(`Deleted "${existing.name}" (past entries preserved)`, 'info');
    },
    [entries, labelsMap, showToast]
  );

  const addWhatsAppContact = useCallback(
    async (name: string, rawPhone: string): Promise<WhatsAppContact | null> => {
      const phone = normalizeWhatsAppPhone(rawPhone);
      if (phone.length < 10) {
        showToast(
          language === 'ur_roman' ? 'Sahi WhatsApp number likhein' : 'Enter a valid WhatsApp number',
          'danger'
        );
        return null;
      }
      const contact: WhatsAppContact = {
        id: generateId('wa'),
        name: name.trim() || 'WhatsApp',
        phone,
        createdAt: new Date().toISOString(),
      };
      await dbPutContact(contact);
      setWhatsappContacts((prev) =>
        [...prev, contact].sort((a, b) => a.name.localeCompare(b.name))
      );
      showToast(
        language === 'ur_roman'
          ? `${contact.name} WhatsApp list mein save ho gaya`
          : `Saved ${contact.name}`
      );
      return contact;
    },
    [language, showToast]
  );

  const deleteWhatsAppContact = useCallback(
    async (id: string) => {
      await dbDeleteContact(id);
      setWhatsappContacts((prev) => prev.filter((c) => c.id !== id));
      showToast(language === 'ur_roman' ? 'Number remove ho gaya' : 'Number removed', 'info');
    },
    [language, showToast]
  );

  const getDateRangeLabel = useCallback((rows: TransactionEntry[]) => {
    if (rows.length === 0) return getTodayISO();
    const dates = rows.map((r) => r.date).sort();
    return dates[0] === dates[dates.length - 1]
      ? dates[0]
      : `${dates[0]} → ${dates[dates.length - 1]}`;
  }, []);

  const exportBackupJson = useCallback(
    async (mode: 'download' | 'share' | 'copy' = 'download') => {
      const nowIso = new Date().toISOString();
      const payload: BackupPayload = {
        app: 'DailyHisaab',
        schemaVersion: 2,
        exportedAt: nowIso,
        poweredBy: 'Fayaz Jamali',
        data: {
          entries,
          dailyRecords: Object.values(dailyRecords),
          labels,
          whatsappContacts,
          language,
          lastBackupAt: nowIso,
        },
      };
      const jsonStr = JSON.stringify(payload, null, 2);
      const filename = `DailyHisaab-backup-${getTodayISO()}.json`;
      const sizeBytes = getByteSize(jsonStr);
      const rangeLabel = getDateRangeLabel(entries);

      let actualMethod: ExportReceipt['method'] = mode;
      let locationHint =
        language === 'ur_roman'
          ? `Phone → Files → Downloads → ${filename}`
          : `Device → Files → Downloads → ${filename}`;

      if (mode === 'copy') {
        const ok = await copyTextSafely(jsonStr);
        if (!ok) {
          showToast('Copy failed — use Save Backup instead', 'danger');
          return;
        }
        locationHint =
          language === 'ur_roman'
            ? 'Clipboard par copy ho gaya — WhatsApp "Saved Messages" ya Notes mein paste kar ke mehfooz rakhein.'
            : 'Copied to clipboard — paste into your own WhatsApp or Notes to keep safe.';
      } else if (mode === 'share') {
        try {
          actualMethod = await shareFileOrDownload(
            jsonStr,
            filename,
            'application/json',
            'DailyHisaab Backup'
          );
          if (actualMethod === 'share') {
            locationHint =
              language === 'ur_roman'
                ? 'Aap ne jahan share kiya (Google Drive / WhatsApp / Files), wahan mehfooz hai.'
                : 'Saved wherever you shared it (Google Drive, WhatsApp, or Files app).';
          }
        } catch {
          return;
        }
      } else {
        downloadFile(jsonStr, filename, 'application/json');
      }

      await dbSetMeta('lastBackupAt', nowIso);
      setLastBackupAt(nowIso);
      setExportReceipt({
        filename,
        kind: 'json',
        exportedAt: nowIso,
        sizeBytes,
        entryCount: entries.length,
        dateRangeLabel: rangeLabel,
        method: actualMethod,
        locationHint,
      });
    },
    [dailyRecords, entries, getDateRangeLabel, labels, language, showToast, whatsappContacts]
  );

  const exportTransactionsCsv = useCallback(
    (rows: TransactionEntry[], filenameSuffix?: string) => {
      const headers = [
        'Date',
        'Time',
        'Type',
        'Wallet',
        'To Wallet',
        'Amount (PKR)',
        'Label (English)',
        'Label (Urdu)',
        'Description',
        'Edited',
      ];
      const sorted = [...rows].sort((a, b) => b.timestamp - a.timestamp);
      const lines = [headers.join(',')];
      for (const e of sorted) {
        const lbl = e.type === 'out' ? getEntryDisplayLabel(e, labelsMap) : null;
        lines.push(
          [
            escapeCsvCell(e.date),
            escapeCsvCell(e.time),
            escapeCsvCell(e.type === 'in' ? 'Money In' : e.type === 'out' ? 'Money Out' : 'Transfer'),
            escapeCsvCell(e.wallet === 'dakhal' ? 'Dakhal' : 'Account'),
            escapeCsvCell(e.toWallet ? (e.toWallet === 'dakhal' ? 'Dakhal' : 'Account') : ''),
            escapeCsvCell(e.amount),
            escapeCsvCell(lbl?.name ?? ''),
            escapeCsvCell(lbl?.urduName ?? ''),
            escapeCsvCell(e.description),
            escapeCsvCell(e.editHistory && e.editHistory.length > 0 ? 'Yes' : 'No'),
          ].join(',')
        );
      }
      const csv = lines.join('\n');
      const suffix = filenameSuffix ? `-${filenameSuffix}` : `-${getTodayISO()}`;
      const filename = `DailyHisaab-entries${suffix}.csv`;
      downloadFile(csv, filename, 'text/csv;charset=utf-8;');

      setExportReceipt({
        filename,
        kind: 'csv',
        exportedAt: new Date().toISOString(),
        sizeBytes: getByteSize(csv),
        entryCount: sorted.length,
        dateRangeLabel: getDateRangeLabel(sorted),
        method: 'download',
        locationHint:
          language === 'ur_roman'
            ? `Phone → Files → Downloads → ${filename}`
            : `Device → Files → Downloads → ${filename}`,
      });
    },
    [getDateRangeLabel, labelsMap, language]
  );

  const importBackupJson = useCallback(
    async (payload: BackupPayload) => {
      const next = await dbReplaceAll(payload.data);
      setEntries(next.entries);
      setDailyRecords(next.dailyRecords);
      setLabels(next.labels);
      setWhatsappContacts(next.whatsappContacts);
      setLanguageState(next.language);
      setLastBackupAt(next.lastBackupAt);
      showToast(
        language === 'ur_roman'
          ? `${next.entries.length} entries wapas aa gayin!`
          : `Restored ${next.entries.length} entries & ${next.labels.length} labels`
      );
    },
    [language, showToast]
  );

  const resetAllData = useCallback(async () => {
    const next = await dbResetAll();
    setEntries(next.entries);
    setDailyRecords(next.dailyRecords);
    setLabels(next.labels);
    setWhatsappContacts(next.whatsappContacts);
    setLanguageState(next.language);
    setLastBackupAt(null);
    setSelectedDate(getTodayISO());
    showToast(language === 'ur_roman' ? 'Sara data reset ho gaya' : 'All local data reset', 'info');
  }, [language, showToast]);

  const value: HisaabContextValue = {
    ready,
    language,
    t,
    setLanguage,
    entries,
    dailyRecords,
    labels,
    labelsMap,
    activeLabels,
    whatsappContacts,
    lastBackupAt,
    activeTab,
    setActiveTab,
    selectedDate,
    setSelectedDate,
    jumpToCloseDate,
    jumpToHomeDate,
    openSettingsLabels,
    openSettingsWhatsApp,
    labelManagerSignal,
    whatsappSectionSignal,
    entryModalOpen,
    editingEntry,
    entryDefaultType,
    entryDateOverride,
    openNewEntryModal,
    openEditEntryModal,
    closeEntryModal,
    openingAdjustDate,
    openOpeningAdjustModal,
    closeOpeningAdjustModal,
    reportPayload,
    openDayReport,
    openRangeReport,
    closeReportModal,
    exportReceipt,
    clearExportReceipt,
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
    addWhatsAppContact,
    deleteWhatsAppContact,
    exportBackupJson,
    exportTransactionsCsv,
    importBackupJson,
    resetAllData,
  };

  return <HisaabContext.Provider value={value}>{children}</HisaabContext.Provider>;
};

export function useHisaab(): HisaabContextValue {
  const ctx = useContext(HisaabContext);
  if (!ctx) throw new Error('useHisaab must be used within HisaabProvider');
  return ctx;
}
