import { BackupPayload, CustomLabel, DailyRecord, TransactionEntry } from '../types';
import { generateId } from '../utils/format';

const DB_NAME = 'dailyhisaab_db';
const DB_VERSION = 1;
const LS_FALLBACK_KEY = 'dailyhisaab_fallback_v1';

const STORE_ENTRIES = 'entries';
const STORE_DAILY = 'dailyRecords';
const STORE_LABELS = 'labels';
const STORE_META = 'meta';

export const DEFAULT_LABELS: Array<{ name: string; color: string }> = [
  { name: 'Expense', color: '#DC2626' },
  { name: 'Liabilities', color: '#EA580C' },
  { name: 'Suppliers', color: '#7C3AED' },
  { name: 'Commetie', color: '#0D9488' },
];

export interface LoadedDatabase {
  entries: TransactionEntry[];
  dailyRecords: Record<string, DailyRecord>;
  labels: CustomLabel[];
  lastBackupAt: string | null;
}

function createDefaultLabels(): CustomLabel[] {
  const now = new Date().toISOString();
  return DEFAULT_LABELS.map((item, idx) => ({
    id: `lbl_${item.name.toLowerCase()}`,
    name: item.name,
    color: item.color,
    archived: false,
    sortOrder: idx,
    createdAt: now,
    updatedAt: now,
  }));
}

let dbPromise: Promise<IDBDatabase> | null = null;
let useFallback = false;

function openIndexedDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_ENTRIES)) {
        const entryStore = db.createObjectStore(STORE_ENTRIES, { keyPath: 'id' });
        entryStore.createIndex('date', 'date', { unique: false });
        entryStore.createIndex('timestamp', 'timestamp', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_DAILY)) {
        db.createObjectStore(STORE_DAILY, { keyPath: 'date' });
      }
      if (!db.objectStoreNames.contains(STORE_LABELS)) {
        db.createObjectStore(STORE_LABELS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
  return dbPromise;
}

function readFallback(): LoadedDatabase {
  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    if (!raw) {
      const seeded: LoadedDatabase = {
        entries: [],
        dailyRecords: {},
        labels: createDefaultLabels(),
        lastBackupAt: null,
      };
      localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as LoadedDatabase;
    return {
      entries: Array.isArray(parsed.entries) ? parsed.entries : [],
      dailyRecords: parsed.dailyRecords ?? {},
      labels: Array.isArray(parsed.labels) ? parsed.labels : createDefaultLabels(),
      lastBackupAt: parsed.lastBackupAt ?? null,
    };
  } catch {
    return {
      entries: [],
      dailyRecords: {},
      labels: createDefaultLabels(),
      lastBackupAt: null,
    };
  }
}

function writeFallback(data: LoadedDatabase): void {
  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function loadDatabase(): Promise<LoadedDatabase> {
  try {
    const db = await openIndexedDb();
    const tx = db.transaction([STORE_ENTRIES, STORE_DAILY, STORE_LABELS, STORE_META], 'readonly');
    const [entries, dailyList, labels, metaInit, metaBackup] = await Promise.all([
      reqToPromise<TransactionEntry[]>(tx.objectStore(STORE_ENTRIES).getAll()),
      reqToPromise<DailyRecord[]>(tx.objectStore(STORE_DAILY).getAll()),
      reqToPromise<CustomLabel[]>(tx.objectStore(STORE_LABELS).getAll()),
      reqToPromise<{ key: string; value: boolean } | undefined>(tx.objectStore(STORE_META).get('initialized')),
      reqToPromise<{ key: string; value: string } | undefined>(tx.objectStore(STORE_META).get('lastBackupAt')),
    ]);

    let finalLabels = labels ?? [];
    if (!metaInit?.value) {
      finalLabels = createDefaultLabels();
      const writeTx = db.transaction([STORE_LABELS, STORE_META], 'readwrite');
      const lblStore = writeTx.objectStore(STORE_LABELS);
      for (const lbl of finalLabels) {
        lblStore.put(lbl);
      }
      writeTx.objectStore(STORE_META).put({ key: 'initialized', value: true });
      await txDone(writeTx);
    }

    const dailyRecords: Record<string, DailyRecord> = {};
    for (const rec of dailyList ?? []) {
      dailyRecords[rec.date] = rec;
    }

    return {
      entries: (entries ?? []).sort((a, b) => b.timestamp - a.timestamp),
      dailyRecords,
      labels: [...finalLabels].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
      lastBackupAt: metaBackup?.value ?? null,
    };
  } catch {
    useFallback = true;
    return readFallback();
  }
}

export async function dbPutEntry(entry: TransactionEntry): Promise<void> {
  if (useFallback) {
    const data = readFallback();
    const idx = data.entries.findIndex((e) => e.id === entry.id);
    if (idx >= 0) data.entries[idx] = entry;
    else data.entries.push(entry);
    data.entries.sort((a, b) => b.timestamp - a.timestamp);
    writeFallback(data);
    return;
  }
  const db = await openIndexedDb();
  const tx = db.transaction(STORE_ENTRIES, 'readwrite');
  tx.objectStore(STORE_ENTRIES).put(entry);
  await txDone(tx);
}

export async function dbPutEntriesBulk(entries: TransactionEntry[]): Promise<void> {
  if (entries.length === 0) return;
  if (useFallback) {
    const data = readFallback();
    const map = new Map(data.entries.map((e) => [e.id, e]));
    for (const entry of entries) map.set(entry.id, entry);
    data.entries = Array.from(map.values()).sort((a, b) => b.timestamp - a.timestamp);
    writeFallback(data);
    return;
  }
  const db = await openIndexedDb();
  const tx = db.transaction(STORE_ENTRIES, 'readwrite');
  const store = tx.objectStore(STORE_ENTRIES);
  for (const entry of entries) store.put(entry);
  await txDone(tx);
}

export async function dbDeleteEntry(id: string): Promise<void> {
  if (useFallback) {
    const data = readFallback();
    data.entries = data.entries.filter((e) => e.id !== id);
    writeFallback(data);
    return;
  }
  const db = await openIndexedDb();
  const tx = db.transaction(STORE_ENTRIES, 'readwrite');
  tx.objectStore(STORE_ENTRIES).delete(id);
  await txDone(tx);
}

export async function dbPutDailyRecord(record: DailyRecord): Promise<void> {
  if (useFallback) {
    const data = readFallback();
    data.dailyRecords[record.date] = record;
    writeFallback(data);
    return;
  }
  const db = await openIndexedDb();
  const tx = db.transaction(STORE_DAILY, 'readwrite');
  tx.objectStore(STORE_DAILY).put(record);
  await txDone(tx);
}

export async function dbPutLabel(label: CustomLabel): Promise<void> {
  if (useFallback) {
    const data = readFallback();
    const idx = data.labels.findIndex((l) => l.id === label.id);
    if (idx >= 0) data.labels[idx] = label;
    else data.labels.push(label);
    writeFallback(data);
    return;
  }
  const db = await openIndexedDb();
  const tx = db.transaction(STORE_LABELS, 'readwrite');
  tx.objectStore(STORE_LABELS).put(label);
  await txDone(tx);
}

export async function dbDeleteLabel(id: string): Promise<void> {
  if (useFallback) {
    const data = readFallback();
    data.labels = data.labels.filter((l) => l.id !== id);
    writeFallback(data);
    return;
  }
  const db = await openIndexedDb();
  const tx = db.transaction(STORE_LABELS, 'readwrite');
  tx.objectStore(STORE_LABELS).delete(id);
  await txDone(tx);
}

export async function dbSetMeta(key: string, value: string | boolean): Promise<void> {
  if (useFallback) {
    const data = readFallback();
    if (key === 'lastBackupAt') data.lastBackupAt = String(value);
    writeFallback(data);
    return;
  }
  const db = await openIndexedDb();
  const tx = db.transaction(STORE_META, 'readwrite');
  tx.objectStore(STORE_META).put({ key, value });
  await txDone(tx);
}

export async function dbReplaceAll(payload: BackupPayload['data']): Promise<LoadedDatabase> {
  const cleanEntries = (payload.entries ?? []).map((e) => ({
    ...e,
    id: e.id || generateId('ent'),
    amount: Number(e.amount) || 0,
  }));
  const cleanLabels = (payload.labels ?? []).map((l, idx) => ({
    ...l,
    id: l.id || generateId('lbl'),
    sortOrder: typeof l.sortOrder === 'number' ? l.sortOrder : idx,
    archived: Boolean(l.archived),
  }));
  const dailyMap: Record<string, DailyRecord> = {};
  for (const rec of payload.dailyRecords ?? []) {
    if (rec && rec.date) dailyMap[rec.date] = rec;
  }

  if (useFallback) {
    const next: LoadedDatabase = {
      entries: cleanEntries.sort((a, b) => b.timestamp - a.timestamp),
      dailyRecords: dailyMap,
      labels: cleanLabels,
      lastBackupAt: payload.lastBackupAt ?? new Date().toISOString(),
    };
    writeFallback(next);
    return next;
  }

  const db = await openIndexedDb();
  const tx = db.transaction([STORE_ENTRIES, STORE_DAILY, STORE_LABELS, STORE_META], 'readwrite');
  tx.objectStore(STORE_ENTRIES).clear();
  tx.objectStore(STORE_DAILY).clear();
  tx.objectStore(STORE_LABELS).clear();

  for (const entry of cleanEntries) tx.objectStore(STORE_ENTRIES).put(entry);
  for (const rec of Object.values(dailyMap)) tx.objectStore(STORE_DAILY).put(rec);
  for (const lbl of cleanLabels) tx.objectStore(STORE_LABELS).put(lbl);
  tx.objectStore(STORE_META).put({ key: 'initialized', value: true });
  if (payload.lastBackupAt) {
    tx.objectStore(STORE_META).put({ key: 'lastBackupAt', value: payload.lastBackupAt });
  }
  await txDone(tx);

  return {
    entries: cleanEntries.sort((a, b) => b.timestamp - a.timestamp),
    dailyRecords: dailyMap,
    labels: [...cleanLabels].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
    lastBackupAt: payload.lastBackupAt ?? null,
  };
}

export async function dbResetAll(): Promise<LoadedDatabase> {
  const defaultLabels = createDefaultLabels();
  if (useFallback) {
    const next: LoadedDatabase = {
      entries: [],
      dailyRecords: {},
      labels: defaultLabels,
      lastBackupAt: null,
    };
    writeFallback(next);
    return next;
  }
  const db = await openIndexedDb();
  const tx = db.transaction([STORE_ENTRIES, STORE_DAILY, STORE_LABELS, STORE_META], 'readwrite');
  tx.objectStore(STORE_ENTRIES).clear();
  tx.objectStore(STORE_DAILY).clear();
  tx.objectStore(STORE_LABELS).clear();
  tx.objectStore(STORE_META).clear();

  for (const lbl of defaultLabels) tx.objectStore(STORE_LABELS).put(lbl);
  tx.objectStore(STORE_META).put({ key: 'initialized', value: true });
  await txDone(tx);

  return {
    entries: [],
    dailyRecords: {},
    labels: defaultLabels,
    lastBackupAt: null,
  };
}
