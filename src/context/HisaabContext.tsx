import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppLanguage,
  BackupPayload,
  CustomLabel,
  DailyRecord,
  DaySnapshot,
  EditAuditItem,
  EntryType,
  ExportReceipt,
  FolderSyncStatus,
  LabelSnapshot,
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
import {
  computeDaySnapshot,
  getEntryDisplayLabels,
  roundMoney,
  sortLabelsByRecency,
} from '../utils/calculations';
import {
  copyTextSafely,
  escapeCsvCell,
  formatPKR,
  generateId,
  getByteSize,
  getTodayISO,
  toTimestamp,
} from '../utils/format';
import {
  DATA_FILE_NAME,
  DATA_FOLDER_LABEL,
  autoSyncDataFile,
  getStorageFolderInfo,
  linkRozKhataDataFolder,
  readAutoBackupFile,
  saveExportFile,
  shareExportFile,
} from '../utils/storageBridge';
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
  labelIds?: string[];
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
  folderSync: FolderSyncStatus;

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
  exportTransactionsCsv: (rows: TransactionEntry[], filenameSuffix?: string) => Promise<void>;
  importBackupJson: (payload: BackupPayload) => Promise<void>;
  syncDataFolderNow: () => Promise<boolean>;
  linkDataFolder: () => Promise<{ linked: boolean; restoredCount?: number; existingBackup?: BackupPayload }>;
  restoreFromDataFolder: () => Promise<boolean>;
  resetAllData: () => Promise<void>;
}

const HisaabContext = createContext<HisaabContextValue | null>(null);

export function parseBackupPayload(rawText: string): BackupPayload | null {
  try {
    const cleaned = rawText.replace(/^\uFEFF/, '').trim();
    if (!cleaned) return null;
    const raw = JSON.parse(cleaned) as Record<string, unknown>;
    if (!raw || typeof raw !== 'object') return null;

    // Support standard { app, schemaVersion, data: { entries, labels, ... } }
    // AND fallback flat { entries, dailyRecords, labels } format
    const rawData = (raw.data && typeof raw.data === 'object' ? raw.data : raw) as Record<string, unknown>;
    if (!Array.isArray(rawData.entries)) return null;

    const dailyRecords = Array.isArray(rawData.dailyRecords)
      ? rawData.dailyRecords
      : rawData.dailyRecords && typeof rawData.dailyRecords === 'object'
        ? Object.values(rawData.dailyRecords as Record<string, DailyRecord>)
        : [];

    return {
      app: raw.app === 'DailyHisaab' ? 'DailyHisaab' : 'RozKhata',
      schemaVersion: raw.schemaVersion === 1 ? 1 : 2,
      exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : new Date().toISOString(),
      poweredBy: 'Fayaz Jamali',
      data: {
        entries: rawData.entries as TransactionEntry[],
        dailyRecords: dailyRecords as DailyRecord[],
        labels: Array.isArray(rawData.labels) ? (rawData.labels as CustomLabel[]) : [],
        whatsappContacts: Array.isArray(rawData.whatsappContacts)
          ? (rawData.whatsappContacts as WhatsAppContact[])
          : [],
        language: rawData.language === 'ur_roman' ? 'ur_roman' : 'en',
        lastBackupAt: typeof rawData.lastBackupAt === 'string' ? rawData.lastBackupAt : undefined,
      },
    };
  } catch {
    return null;
  }
}

function isValidBackupPayload(raw: unknown): raw is BackupPayload {
  if (!raw || typeof raw !== 'object') return false;
  const p = raw as BackupPayload;
  return Boolean(p.data && Array.isArray(p.data.entries));
}

export const HisaabProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [language, setLanguageState] = useState<AppLanguage>('en');
  const [entries, setEntries] = useState<TransactionEntry[]>([]);
  const [dailyRecords, setDailyRecords] = useState<Record<string, DailyRecord>>({});
  const [labels, setLabels] = useState<CustomLabel[]>([]);
  const [whatsappContacts, setWhatsappContacts] = useState<WhatsAppContact[]>([]);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const [folderSync, setFolderSync] = useState<FolderSyncStatus>({
    isNative: false,
    folderPath: DATA_FOLDER_LABEL,
    dataFile: DATA_FILE_NAME,
    humanPath: `Internal Storage → Documents → RozKhata Data → ${DATA_FILE_NAME}`,
    linked: false,
    lastSyncedAt: null,
    lastSizeBytes: null,
    syncError: null,
  });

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

  const skipFirstAutoSyncRef = useRef(true);

  const t = useMemo(() => getStrings(language), [language]);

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
    Promise.all([loadDatabase(), getStorageFolderInfo()])
      .then(async ([db, info]) => {
        if (!mounted) return;
        let currentDb = db;

        // Fresh install auto-restore: if local DB has zero entries and rozkhata-data.json exists, restore it automatically!
        if (info.isNative && db.entries.length === 0 && Object.keys(db.dailyRecords).length === 0) {
          const existing = await readAutoBackupFile();
          if (existing.found && existing.content) {
            try {
              const parsed = JSON.parse(existing.content);
              if (isValidBackupPayload(parsed) && parsed.data.entries.length > 0) {
                currentDb = await dbReplaceAll(parsed.data);
                if (mounted) {
                  showToast(`Restored ${currentDb.entries.length} entries from RozKhata Data folder!`);
                }
              }
            } catch {
              // Ignore corrupt file silently
            }
          }
        }

        if (!mounted) return;
        setEntries(currentDb.entries);
        setDailyRecords(currentDb.dailyRecords);
        setLabels(currentDb.labels);
        setWhatsappContacts(currentDb.whatsappContacts);
        setLanguageState(currentDb.language);
        setLastBackupAt(currentDb.lastBackupAt);
        setFolderSync((prev) => ({
          ...prev,
          isNative: info.isNative,
          folderPath: info.folderPath,
          dataFile: info.dataFile,
          humanPath: info.humanPath,
          linked: info.linked,
        }));
        setReady(true);
      })
      .catch(() => {
        if (!mounted) return;
        setReady(true);
      });
    return () => {
      mounted = false;
    };
  }, [showToast]);

  const buildBackupJsonString = useCallback(() => {
    const nowIso = new Date().toISOString();
    const payload: BackupPayload = {
      app: 'RozKhata',
      schemaVersion: 2,
      exportedAt: nowIso,
      poweredBy: 'Fayaz Jamali',
      data: {
        entries,
        dailyRecords: Object.values(dailyRecords),
        labels,
        whatsappContacts,
        language,
        lastBackupAt: lastBackupAt || nowIso,
      },
    };
    return { payload, jsonStr: JSON.stringify(payload, null, 2), nowIso };
  }, [dailyRecords, entries, labels, language, lastBackupAt, whatsappContacts]);

  // Continuously keep Documents/RozKhata Data/rozkhata-data.json updated offline on Android
  useEffect(() => {
    if (!ready || !folderSync.isNative) return;
    const delay = skipFirstAutoSyncRef.current ? 400 : 1200;
    skipFirstAutoSyncRef.current = false;

    const timer = setTimeout(() => {
      const { jsonStr, nowIso } = buildBackupJsonString();
      void autoSyncDataFile(jsonStr).then((res) => {
        if (!res) return;
        setFolderSync((prev) => ({
          ...prev,
          linked: res.linkedFolder || prev.linked,
          humanPath: res.location || prev.humanPath,
          lastSyncedAt: nowIso,
          lastSizeBytes: res.sizeBytes,
          syncError: null,
        }));
      });
    }, delay);

    return () => clearTimeout(timer);
  }, [ready, folderSync.isNative, entries, dailyRecords, labels, whatsappContacts, language, buildBackupJsonString]);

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

  // Recent-first priority everywhere! Most recently used label appears #1, 2nd #2, etc.
  const activeLabels = useMemo(
    () => sortLabelsByRecency(labels.filter((l) => !l.archived), entries),
    [entries, labels]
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
      const existing = input.id ? entries.find((e) => e.id === input.id) : undefined;
      const isDateClosed = Boolean(dailyRecords[input.date]?.isClosed);
      const wasOldDateClosed = existing ? Boolean(dailyRecords[existing.date]?.isClosed) : false;

      // Resolve multi-label list (backward compatible with legacy single labelId)
      const requestedIds: string[] = supportsLabel
        ? Array.from(
            new Set(
              (Array.isArray(input.labelIds) && input.labelIds.length > 0
                ? input.labelIds
                : input.labelId
                  ? [input.labelId]
                  : []
              ).filter(Boolean)
            )
          )
        : [];

      const resolvedSnapshots: LabelSnapshot[] = [];
      const resolvedLiveIds: string[] = [];
      const existingSnapMap = new Map<string, LabelSnapshot>();
      if (existing?.labelSnapshots) {
        for (const s of existing.labelSnapshots) existingSnapMap.set(s.id, s);
      }

      for (const lid of requestedIds) {
        const live = labelsMap[lid];
        if (live) {
          resolvedLiveIds.push(live.id);
          resolvedSnapshots.push({
            id: live.id,
            name: live.name,
            urduName: live.urduName ?? null,
            color: live.color,
          });
        } else {
          const hist = existingSnapMap.get(lid);
          if (hist) resolvedSnapshots.push(hist);
        }
      }

      // Preserve deleted legacy label snapshot if editing without changing labels
      if (
        supportsLabel &&
        resolvedSnapshots.length === 0 &&
        existing &&
        !existing.labelId &&
        existing.labelSnapshot &&
        (!input.labelIds || input.labelIds.length === 0) &&
        !input.labelId
      ) {
        resolvedSnapshots.push({
          id: `hist_${existing.labelSnapshot.toLowerCase().replace(/\s+/g, '_')}`,
          name: existing.labelSnapshot,
          urduName: existing.labelUrduSnapshot ?? null,
          color: existing.labelColorSnapshot || '#64748B',
        });
      }

      const primarySnap = resolvedSnapshots[0] ?? null;
      const primaryLiveId = resolvedLiveIds[0] ?? null;

      const editHistory: EditAuditItem[] = existing?.editHistory ? [...existing.editHistory] : [];
      if (existing) {
        const changes: string[] = [];
        if (existing.type !== input.type) changes.push(`Type ${existing.type} → ${input.type}`);
        if (existing.amount !== amount) changes.push(`${formatPKR(existing.amount)} → ${formatPKR(amount)}`);
        if (existing.wallet !== input.wallet) changes.push(`Wallet ${existing.wallet} → ${input.wallet}`);
        if (existing.type === 'transfer' && existing.toWallet !== input.toWallet) {
          changes.push(`To ${existing.toWallet} → ${input.toWallet}`);
        }
        const prevNames = existing.labelSnapshots?.map((s) => s.name).join(', ') || existing.labelSnapshot || 'None';
        const nextNames = resolvedSnapshots.map((s) => s.name).join(', ') || 'None';
        if (prevNames !== nextNames) {
          changes.push(`Labels ${prevNames} → ${nextNames}`);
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

      const record: TransactionEntry = {
        id: existing?.id || generateId('ent'),
        type: input.type,
        amount,
        wallet: input.wallet,
        toWallet:
          input.type === 'transfer'
            ? input.toWallet ?? (input.wallet === 'dakhal' ? 'account' : 'dakhal')
            : undefined,
        labelId: supportsLabel ? primaryLiveId : null,
        labelSnapshot: supportsLabel ? (primarySnap?.name ?? null) : null,
        labelUrduSnapshot: supportsLabel ? (primarySnap?.urduName ?? null) : null,
        labelColorSnapshot: supportsLabel ? (primarySnap?.color ?? null) : null,
        labelIds: supportsLabel ? resolvedLiveIds : [],
        labelSnapshots: supportsLabel ? resolvedSnapshots : [],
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

      // Update lastUsedAt on every selected label so recent labels stay #1, #2, etc.
      if (resolvedLiveIds.length > 0) {
        const updatedLabelList: CustomLabel[] = [];
        for (const lid of resolvedLiveIds) {
          const live = labelsMap[lid];
          if (live) {
            const bumped: CustomLabel = { ...live, lastUsedAt: nowIso, updatedAt: nowIso };
            updatedLabelList.push(bumped);
            await dbPutLabel(bumped);
          }
        }
        if (updatedLabelList.length > 0) {
          const bumpedMap = new Map(updatedLabelList.map((l) => [l.id, l]));
          setLabels((prev) => prev.map((l) => bumpedMap.get(l.id) ?? l));
        }
      }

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

      const impacted = entries.filter(
        (e) => e.labelId === id || (Array.isArray(e.labelIds) && e.labelIds.includes(id))
      );
      if (impacted.length > 0) {
        const synced = impacted.map((e) => {
          const nextSnaps = Array.isArray(e.labelSnapshots)
            ? e.labelSnapshots.map((s) =>
                s.id === id ? { ...s, name: trimmed, urduName: cleanUrdu ?? null, color } : s
              )
            : e.labelSnapshots;
          return {
            ...e,
            labelSnapshot: e.labelId === id ? trimmed : e.labelSnapshot,
            labelUrduSnapshot: e.labelId === id ? (cleanUrdu ?? null) : e.labelUrduSnapshot,
            labelColorSnapshot: e.labelId === id ? color : e.labelColorSnapshot,
            labelSnapshots: nextSnaps,
          };
        });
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
      const impacted = entries.filter(
        (e) =>
          e.labelId === id ||
          (Array.isArray(e.labelIds) && e.labelIds.includes(id)) ||
          (Array.isArray(e.labelSnapshots) && e.labelSnapshots.some((s) => s.id === id))
      );
      if (impacted.length > 0) {
        const updatedEntries = impacted.map((e) => {
          const nextIds = Array.isArray(e.labelIds) ? e.labelIds.filter((lid) => lid !== id) : e.labelIds;
          const nextSnaps = Array.isArray(e.labelSnapshots)
            ? e.labelSnapshots.map((s) =>
                s.id === id
                  ? { ...s, name: existing.name, urduName: existing.urduName ?? null, color: existing.color }
                  : s
              )
            : e.labelSnapshots;
          return {
            ...e,
            labelId: e.labelId === id ? null : e.labelId,
            labelSnapshot: e.labelId === id ? existing.name : e.labelSnapshot,
            labelUrduSnapshot: e.labelId === id ? (existing.urduName ?? null) : e.labelUrduSnapshot,
            labelColorSnapshot: e.labelId === id ? existing.color : e.labelColorSnapshot,
            labelIds: nextIds,
            labelSnapshots: nextSnaps,
          };
        });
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
      const { jsonStr, nowIso } = buildBackupJsonString();
      const filename = `RozKhata-backup-${getTodayISO()}.json`;
      const sizeBytes = getByteSize(jsonStr);
      const rangeLabel = getDateRangeLabel(entries);

      let actualMethod: ExportReceipt['method'] = mode;
      let locationHint = `Internal Storage → Documents → RozKhata Data → ${filename}`;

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
          const shared = await shareExportFile(
            jsonStr,
            filename,
            'application/json',
            'RozKhata Backup'
          );
          actualMethod = shared.method;
          locationHint = shared.location;
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          showToast(
            language === 'ur_roman' ? 'Backup share nahi ho saka' : 'Could not share backup file',
            'danger'
          );
          return;
        }
      } else {
        try {
          const saved = await saveExportFile(jsonStr, filename, 'application/json');
          actualMethod = saved.method;
          locationHint = saved.location;
        } catch (err) {
          showToast(
            language === 'ur_roman'
              ? 'Backup file save nahi hui — Share ya Copy try karein'
              : `Could not save backup (${err instanceof Error ? err.message : 'storage error'})`,
            'danger'
          );
          return;
        }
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
    [buildBackupJsonString, entries, getDateRangeLabel, language, showToast]
  );

  const exportTransactionsCsv = useCallback(
    async (rows: TransactionEntry[], filenameSuffix?: string) => {
      const headers = [
        'Date',
        'Time',
        'Type',
        'Wallet',
        'To Wallet',
        'Amount (PKR)',
        'Labels (English)',
        'Labels (Urdu)',
        'Description',
        'Edited',
      ];
      const sorted = [...rows].sort((a, b) => b.timestamp - a.timestamp);
      const lines = [headers.join(',')];
      for (const e of sorted) {
        const lbls = e.type !== 'transfer' ? getEntryDisplayLabels(e, labelsMap) : [];
        lines.push(
          [
            escapeCsvCell(e.date),
            escapeCsvCell(e.time),
            escapeCsvCell(e.type === 'in' ? 'Money In' : e.type === 'out' ? 'Money Out' : 'Transfer'),
            escapeCsvCell(e.wallet === 'dakhal' ? 'Dakhal' : 'Account'),
            escapeCsvCell(e.toWallet ? (e.toWallet === 'dakhal' ? 'Dakhal' : 'Account') : ''),
            escapeCsvCell(e.amount),
            escapeCsvCell(lbls.map((l) => l.name).join(' | ')),
            escapeCsvCell(lbls.map((l) => l.urduName || '').filter(Boolean).join(' | ')),
            escapeCsvCell(e.description),
            escapeCsvCell(e.editHistory && e.editHistory.length > 0 ? 'Yes' : 'No'),
          ].join(',')
        );
      }
      const csv = lines.join('\n');
      const suffix = filenameSuffix ? `-${filenameSuffix}` : `-${getTodayISO()}`;
      const filename = `RozKhata-entries${suffix}.csv`;
      try {
        const saved = await saveExportFile(csv, filename, 'text/csv');

        setExportReceipt({
          filename,
          kind: 'csv',
          exportedAt: new Date().toISOString(),
          sizeBytes: getByteSize(csv),
          entryCount: sorted.length,
          dateRangeLabel: getDateRangeLabel(sorted),
          method: saved.method,
          locationHint: saved.location,
        });
      } catch {
        showToast(language === 'ur_roman' ? 'CSV export nahi ho saka' : 'Could not export CSV file', 'danger');
      }
    },
    [getDateRangeLabel, labelsMap, language, showToast]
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

  const syncDataFolderNow = useCallback(async (): Promise<boolean> => {
    const { jsonStr, nowIso } = buildBackupJsonString();
    const res = await autoSyncDataFile(jsonStr);
    if (!res || !res.ok) {
      showToast(
        folderSync.isNative
          ? res?.error || 'Could not write RozKhata Data folder — tap Link Folder'
          : 'Auto folder sync runs inside the Android APK',
        folderSync.isNative ? 'danger' : 'info'
      );
      return false;
    }
    setFolderSync((prev) => ({
      ...prev,
      linked: res.linkedFolder || prev.linked,
      humanPath: res.location || prev.humanPath,
      lastSyncedAt: nowIso,
      lastSizeBytes: res.sizeBytes,
      syncError: null,
    }));
    showToast(`Synced to ${res.location || 'RozKhata Data/rozkhata-data.json'}`);
    return true;
  }, [buildBackupJsonString, folderSync.isNative, showToast]);

  const linkDataFolder = useCallback(async (): Promise<{
    linked: boolean;
    restoredCount?: number;
    existingBackup?: BackupPayload;
  }> => {
    const res = await linkRozKhataDataFolder();
    if (!res.linked) return { linked: false };

    let restoredCount: number | undefined;
    let existingBackup: BackupPayload | undefined;
    if (res.hasExistingData && res.content) {
      const parsed = parseBackupPayload(res.content);
      if (parsed && parsed.data.entries.length > 0) {
        if (entries.length === 0) {
          const next = await dbReplaceAll(parsed.data);
          setEntries(next.entries);
          setDailyRecords(next.dailyRecords);
          setLabels(next.labels);
          setWhatsappContacts(next.whatsappContacts);
          setLanguageState(next.language);
          setLastBackupAt(next.lastBackupAt);
          restoredCount = next.entries.length;
        } else {
          existingBackup = parsed;
        }
      }
    }

    const info = await getStorageFolderInfo();
    setFolderSync((prev) => ({ ...prev, linked: true, humanPath: info.humanPath, syncError: null }));
    if (!existingBackup) {
      showToast(
        restoredCount
          ? `Folder linked & restored ${restoredCount} entries!`
          : 'RozKhata Data folder linked!'
      );
    }
    return { linked: true, restoredCount, existingBackup };
  }, [entries.length, showToast]);

  const restoreFromDataFolder = useCallback(async (): Promise<boolean> => {
    const existing = await readAutoBackupFile();
    if (!existing.found || !existing.content) {
      showToast(
        language === 'ur_roman'
          ? 'RozKhata Data folder mein file nahi mili. Link Folder ya Restore Backup (.json) use karein.'
          : 'No rozkhata-data.json found yet. Use Link Folder or Restore Backup (.json).',
        'info'
      );
      return false;
    }
    const parsed = parseBackupPayload(existing.content);
    if (!parsed || !isValidBackupPayload(parsed)) {
      showToast('Invalid rozkhata-data.json format', 'danger');
      return false;
    }
    await importBackupJson(parsed);
    return true;
  }, [importBackupJson, language, showToast]);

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
    folderSync,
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
    syncDataFolderNow,
    linkDataFolder,
    restoreFromDataFolder,
    resetAllData,
  };

  return <HisaabContext.Provider value={value}>{children}</HisaabContext.Provider>;
};

export function useHisaab(): HisaabContextValue {
  const ctx = useContext(HisaabContext);
  if (!ctx) throw new Error('useHisaab must be used within HisaabProvider');
  return ctx;
}
