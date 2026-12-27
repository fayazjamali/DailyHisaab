export type WalletType = 'dakhal' | 'account';
export type EntryType = 'in' | 'out' | 'transfer';
export type NavTab = 'home' | 'history' | 'close' | 'settings';
export type AppLanguage = 'en' | 'ur_roman';
export type ReportLanguage = 'en' | 'ur_roman' | 'ur';

export interface EditAuditItem {
  editedAt: string; // ISO timestamp
  note: string;
  summary: string;
}

export interface LabelSnapshot {
  id: string;
  name: string;
  urduName?: string | null;
  color: string;
}

export interface TransactionEntry {
  id: string;
  type: EntryType;
  amount: number; // positive PKR amount
  wallet: WalletType; // 'in' | 'out': wallet affected; 'transfer': source wallet
  toWallet?: WalletType; // 'transfer': destination wallet
  labelId?: string | null; // primary label id (backward compatible)
  labelSnapshot?: string | null; // primary preserved historical label name
  labelUrduSnapshot?: string | null; // primary preserved Urdu / Roman Urdu name
  labelColorSnapshot?: string | null; // primary preserved hex color
  labelIds?: string[]; // multiple selected label ids (for both Money In and Money Out)
  labelSnapshots?: LabelSnapshot[]; // preserved snapshots for every attached label
  description: string;
  date: string; // local YYYY-MM-DD
  time: string; // local HH:mm (24h)
  timestamp: number; // epoch ms constructed from local date + time
  createdAt: string; // ISO
  updatedAt?: string; // ISO
  editedAfterClose?: boolean;
  editHistory?: EditAuditItem[];
}

export type LabelKind = 'out' | 'in' | 'both';

export interface CustomLabel {
  id: string;
  name: string;
  urduName?: string; // Roman Urdu / Urdu display name
  color: string;
  kind?: LabelKind; // defaults to 'out' for backward compatibility
  archived: boolean;
  sortOrder: number;
  lastUsedAt?: string; // ISO timestamp for recent-first priority ordering
  createdAt: string;
  updatedAt: string;
}

export interface WhatsAppContact {
  id: string;
  name: string;
  phone: string; // normalized digits e.g. 923001234567
  createdAt: string;
}

export interface ExportReceipt {
  filename: string;
  kind: 'json' | 'csv';
  exportedAt: string;
  sizeBytes: number;
  entryCount: number;
  dateRangeLabel: string;
  method: 'download' | 'share' | 'copy';
  locationHint: string;
}

export interface FolderSyncStatus {
  isNative: boolean;
  folderPath: string;
  dataFile: string;
  humanPath: string;
  linked: boolean;
  lastSyncedAt: string | null;
  lastSizeBytes: number | null;
  syncError: string | null;
}

export interface OpeningAdjustment {
  previousDakhal: number;
  previousAccount: number;
  newDakhal: number;
  newAccount: number;
  note: string;
  adjustedAt: string; // ISO
}

export interface DailyClosing {
  actualDakhal: number;
  actualAccount: number;
  expectedDakhalAtClose: number;
  expectedAccountAtClose: number;
  diffDakhalAtClose: number; // actual - expected (+ over, - short, 0 matched)
  diffAccountAtClose: number;
  closedAt: string; // ISO
  note?: string;
  revisionCount: number;
  lastModifiedAfterCloseAt?: string;
}

export interface DailyRecord {
  date: string; // YYYY-MM-DD
  openingDakhal: number;
  openingAccount: number;
  openingConfirmed: boolean;
  openingSourceDate: string | null;
  openingSourceType: 'initial' | 'verified_closing' | 'unclosed_carry' | 'manual';
  openingAdjustmentHistory: OpeningAdjustment[];
  closing: DailyClosing | null;
  isClosed: boolean;
  updatedAt: string;
}

export interface ResolvedOpening {
  dakhal: number;
  account: number;
  sourceDate: string | null;
  sourceType: 'initial' | 'verified_closing' | 'unclosed_carry' | 'manual';
  confirmed: boolean;
  adjustments: OpeningAdjustment[];
}

export interface DaySnapshot {
  date: string;
  opening: ResolvedOpening;
  dakhalIn: number;
  accountIn: number;
  dakhalOut: number;
  accountOut: number;
  transferDakhalToAccount: number;
  transferAccountToDakhal: number;
  expectedDakhal: number;
  expectedAccount: number;
  combinedAmount: number;
  totalWentOut: number;
  dakhalGotToday: number;
  accountGotToday: number;
  entries: TransactionEntry[];
  isClosed: boolean;
  closing: DailyClosing | null;
  hasPostCloseChange: boolean;
  liveDiffDakhal: number | null;
  liveDiffAccount: number | null;
  mismatchStatus: 'open' | 'matched' | 'over' | 'short' | 'mixed';
}

export interface BackupPayload {
  app: 'RozKhata' | 'DailyHisaab';
  schemaVersion: 1 | 2;
  exportedAt: string;
  poweredBy: 'Fayaz Jamali';
  data: {
    entries: TransactionEntry[];
    dailyRecords: DailyRecord[];
    labels: CustomLabel[];
    whatsappContacts?: WhatsAppContact[];
    language?: AppLanguage;
    lastBackupAt?: string;
  };
}

export interface WhatsAppReportPayload {
  mode: 'day' | 'range';
  title: string;
  dayDate?: string;
  startDate?: string;
  endDate?: string;
  walletFilter?: WalletFilter;
}

export type DatePreset = 'today' | 'yesterday' | 'this_week' | 'this_month' | 'this_year' | 'all_time';
export type HistoryDateMode = 'preset' | 'single' | 'range';
export type WalletFilter = 'all' | 'dakhal' | 'account';
