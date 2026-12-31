import {
  AppLanguage,
  BackupPayload,
  CustomLabel,
  DailyRecord,
  TransactionEntry,
  WhatsAppContact,
} from '../types';
import { generateId } from '../utils/format';

const DB_NAME = 'dailyhisaab_db';
const DB_VERSION = 2;
const LS_FALLBACK_KEY = 'dailyhisaab_fallback_v2';

const STORE_ENTRIES = 'entries';
const STORE_DAILY = 'dailyRecords';
const STORE_LABELS = 'labels';
const STORE_CONTACTS = 'whatsappContacts';
const STORE_META = 'meta';

export const DEFAULT_LABELS: Array<{ name: string; urduName: string; color: string; kind: 'out' | 'in' }> = [
  { name: 'Expense', urduName: 'Kharchay (خرچے)', color: '#DC2626', kind: 'out' },
  { name: 'Liabilities', urduName: 'Zimmedari (ذمہ داری)', color: '#EA580C', kind: 'out' },
  { name: 'Suppliers', urduName: 'Maal / Supplier (سپلائر)', color: '#7C3AED', kind: 'out' },
  { name: 'Commetie', urduName: 'Commetie (کمیٹی)', color: '#0D9488', kind: 'out' },
  { name: 'Shop Sale', urduName: 'Dukaan Sale (دکان سیل)', color: '#059669', kind: 'in' },
  { name: 'Client Collection', urduName: 'Wasooli (وصولی)', color: '#0284C7', kind: 'in' },
  { name: 'Other Income', urduName: 'Deegar Amdani (دیگر آمدنی)', color: '#0D9488', kind: 'in' },
];

export interface LoadedDatabase {
  entries: TransactionEntry[];
  dailyRecords: Record<string, DailyRecord>;
  labels: CustomLabel[];
  whatsappContacts: WhatsAppContact[];
  language: AppLanguage;
  lastBackupAt: string | null;
}

function createDefaultLabels(): CustomLabel[] {
  const now = new Date().toISOString();
  return DEFAULT_LABELS.map((item, idx) => ({
    id: `lbl_${item.name.toLowerCase().replace(/\s+/g, '_')}`,
    name: item.name,
    urduName: item.urduName,
    color: item.color,
    kind: item.kind,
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
      if (!db.objectStoreNames.contains(STORE_CONTACTS)) {
        db.createObjectStore(STORE_CONTACTS, { keyPath: 'id' });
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
    const raw = localStorage.getItem(LS_FALLBACK_KEY) || localStorage.getItem('dailyhisaab_fallback_v1');
    if (!raw) {
      const seeded: LoadedDatabase = {
        entries: [],
        dailyRecords: {},
        labels: createDefaultLabels(),
        whatsappContacts: [],
        language: 'en',
        lastBackupAt: null,
      };
      localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as Partial<LoadedDatabase>;
    const labels = Array.isArray(parsed.labels) ? backfillDefaultLabelMeta(parsed.labels) : createDefaultLabels();
    return {
      entries: Array.isArray(parsed.entries) ? parsed.entries : [],
      dailyRecords: parsed.dailyRecords ?? {},
      labels,
      whatsappContacts: Array.isArray(parsed.whatsappContacts) ? parsed.whatsappContacts : [],
      language: parsed.language === 'ur_roman' ? 'ur_roman' : 'en',
      lastBackupAt: parsed.lastBackupAt ?? null,
    };
  } catch {
    return {
      entries: [],
      dailyRecords: {},
      labels: createDefaultLabels(),
      whatsappContacts: [],
      language: 'en',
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

function backfillDefaultLabelMeta(labels: CustomLabel[]): CustomLabel[] {
  const defaultMap = new Map(DEFAULT_LABELS.map((d) => [d.name.toLowerCase(), d]));
  return labels.map((l) => {
    const def = defaultMap.get(l.name.toLowerCase());
    const nextUrdu = l.urduName && l.urduName.trim() ? l.urduName : def?.urduName;
    const nextKind = l.kind ?? def?.kind ?? 'out';
    if (nextUrdu === l.urduName && nextKind === l.kind) return l;
    return { ...l, urduName: nextUrdu, kind: nextKind };
  });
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
    const tx = db.transaction(
      [STORE_ENTRIES, STORE_DAILY, STORE_LABELS, STORE_CONTACTS, STORE_META],
      'readonly'
    );
    const [entries, dailyList, labels, contacts, metaInit, metaInSeeded, metaBackup, metaLang] = await Promise.all([
      reqToPromise<TransactionEntry[]>(tx.objectStore(STORE_ENTRIES).getAll()),
      reqToPromise<DailyRecord[]>(tx.objectStore(STORE_DAILY).getAll()),
      reqToPromise<CustomLabel[]>(tx.objectStore(STORE_LABELS).getAll()),
      reqToPromise<WhatsAppContact[]>(tx.objectStore(STORE_CONTACTS).getAll()),
      reqToPromise<{ key: string; value: boolean } | undefined>(tx.objectStore(STORE_META).get('initialized')),
      reqToPromise<{ key: string; value: boolean } | undefined>(tx.objectStore(STORE_META).get('inLabelsSeeded')),
      reqToPromise<{ key: string; value: string } | undefined>(tx.objectStore(STORE_META).get('lastBackupAt')),
      reqToPromise<{ key: string; value: string } | undefined>(tx.objectStore(STORE_META).get('language')),
    ]);

    let finalLabels = labels ?? [];
    if (!metaInit?.value) {
      finalLabels = createDefaultLabels();
      const writeTx = db.transaction([STORE_LABELS, STORE_META], 'readwrite');
      const lblStore = writeTx.objectStore(STORE_LABELS);
      for (const lbl of finalLabels) lblStore.put(lbl);
      writeTx.objectStore(STORE_META).put({ key: 'initialized', value: true });
      writeTx.objectStore(STORE_META).put({ key: 'inLabelsSeeded', value: true });
      await txDone(writeTx);
    } else {
      const backfilled = backfillDefaultLabelMeta(finalLabels);
      const changed = backfilled.filter(
        (lbl, i) => lbl.urduName !== finalLabels[i]?.urduName || lbl.kind !== finalLabels[i]?.kind
      );
      const toSeed: CustomLabel[] = [];
      if (!metaInSeeded?.value) {
        const now = new Date().toISOString();
        const existingNames = new Set(backfilled.map((l) => l.name.toLowerCase()));
        DEFAULT_LABELS.filter((d) => d.kind === 'in').forEach((d, idx) => {
          if (!existingNames.has(d.name.toLowerCase())) {
            toSeed.push({
              id: `lbl_${d.name.toLowerCase().replace(/\s+/g, '_')}`,
              name: d.name,
              urduName: d.urduName,
              color: d.color,
              kind: 'in',
              archived: false,
              sortOrder: backfilled.length + idx,
              createdAt: now,
              updatedAt: now,
            });
          }
        });
      }
      if (changed.length > 0 || toSeed.length > 0 || !metaInSeeded?.value) {
        const writeTx = db.transaction([STORE_LABELS, STORE_META], 'readwrite');
        const store = writeTx.objectStore(STORE_LABELS);
        for (const lbl of [...changed, ...toSeed]) store.put(lbl);
        writeTx.objectStore(STORE_META).put({ key: 'inLabelsSeeded', value: true });
        await txDone(writeTx);
        finalLabels = [...backfilled, ...toSeed];
      }
    }

    const dailyRecords: Record<string, DailyRecord> = {};
    for (const rec of dailyList ?? []) {
      dailyRecords[rec.date] = rec;
    }

    return {
      entries: (entries ?? []).sort((a, b) => b.timestamp - a.timestamp),
      dailyRecords,
      labels: [...finalLabels].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
      whatsappContacts: (contacts ?? []).sort((a, b) => a.name.localeCompare(b.name)),
      language: metaLang?.value === 'ur_roman' ? 'ur_roman' : 'en',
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

export async function dbPutContact(contact: WhatsAppContact): Promise<void> {
  if (useFallback) {
    const data = readFallback();
    const idx = data.whatsappContacts.findIndex((c) => c.id === contact.id);
    if (idx >= 0) data.whatsappContacts[idx] = contact;
    else data.whatsappContacts.push(contact);
    writeFallback(data);
    return;
  }
  const db = await openIndexedDb();
  const tx = db.transaction(STORE_CONTACTS, 'readwrite');
  tx.objectStore(STORE_CONTACTS).put(contact);
  await txDone(tx);
}

export async function dbDeleteContact(id: string): Promise<void> {
  if (useFallback) {
    const data = readFallback();
    data.whatsappContacts = data.whatsappContacts.filter((c) => c.id !== id);
    writeFallback(data);
    return;
  }
  const db = await openIndexedDb();
  const tx = db.transaction(STORE_CONTACTS, 'readwrite');
  tx.objectStore(STORE_CONTACTS).delete(id);
  await txDone(tx);
}

export async function dbSetMeta(key: string, value: string | boolean): Promise<void> {
  if (useFallback) {
    const data = readFallback();
    if (key === 'lastBackupAt') data.lastBackupAt = String(value);
    if (key === 'language') data.language = value === 'ur_roman' ? 'ur_roman' : 'en';
    writeFallback(data);
    return;
  }
  const db = await openIndexedDb();
  const tx = db.transaction(STORE_META, 'readwrite');
  tx.objectStore(STORE_META).put({ key, value });
  await txDone(tx);
}

export async function dbReplaceAll(payload: BackupPayload['data']): Promise<LoadedDatabase> {
  const cleanEntries = (Array.isArray(payload.entries) ? payload.entries : []).map((e) => ({
    ...e,
    id: e.id || generateId('ent'),
    amount: Number(e.amount) || 0,
  }));
  const rawLabels = Array.isArray(payload.labels) && payload.labels.length > 0
    ? payload.labels
    : createDefaultLabels();
  const cleanLabels = backfillDefaultLabelMeta(
    rawLabels.map((l, idx) => ({
      ...l,
      id: l.id || generateId('lbl'),
      sortOrder: typeof l.sortOrder === 'number' ? l.sortOrder : idx,
      archived: Boolean(l.archived),
    }))
  );
  const cleanContacts = (Array.isArray(payload.whatsappContacts) ? payload.whatsappContacts : []).map((c) => ({
    ...c,
    id: c.id || generateId('wa'),
  }));
  const dailyMap: Record<string, DailyRecord> = {};
  const rawDaily = payload.dailyRecords as unknown;
  const dailyList: DailyRecord[] = Array.isArray(rawDaily)
    ? rawDaily
    : rawDaily && typeof rawDaily === 'object'
      ? Object.values(rawDaily as Record<string, DailyRecord>)
      : [];
  for (const rec of dailyList) {
    if (rec && rec.date) dailyMap[rec.date] = rec;
  }
  const language: AppLanguage = payload.language === 'ur_roman' ? 'ur_roman' : 'en';

  if (useFallback) {
    const next: LoadedDatabase = {
      entries: cleanEntries.sort((a, b) => b.timestamp - a.timestamp),
      dailyRecords: dailyMap,
      labels: cleanLabels,
      whatsappContacts: cleanContacts,
      language,
      lastBackupAt: payload.lastBackupAt ?? new Date().toISOString(),
    };
    writeFallback(next);
    return next;
  }

  const db = await openIndexedDb();
  const tx = db.transaction(
    [STORE_ENTRIES, STORE_DAILY, STORE_LABELS, STORE_CONTACTS, STORE_META],
    'readwrite'
  );
  tx.objectStore(STORE_ENTRIES).clear();
  tx.objectStore(STORE_DAILY).clear();
  tx.objectStore(STORE_LABELS).clear();
  tx.objectStore(STORE_CONTACTS).clear();

  for (const entry of cleanEntries) tx.objectStore(STORE_ENTRIES).put(entry);
  for (const rec of Object.values(dailyMap)) tx.objectStore(STORE_DAILY).put(rec);
  for (const lbl of cleanLabels) tx.objectStore(STORE_LABELS).put(lbl);
  for (const contact of cleanContacts) tx.objectStore(STORE_CONTACTS).put(contact);
  tx.objectStore(STORE_META).put({ key: 'initialized', value: true });
  tx.objectStore(STORE_META).put({ key: 'language', value: language });
  if (payload.lastBackupAt) {
    tx.objectStore(STORE_META).put({ key: 'lastBackupAt', value: payload.lastBackupAt });
  }
  await txDone(tx);

  return {
    entries: cleanEntries.sort((a, b) => b.timestamp - a.timestamp),
    dailyRecords: dailyMap,
    labels: [...cleanLabels].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
    whatsappContacts: cleanContacts,
    language,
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
      whatsappContacts: [],
      language: 'en',
      lastBackupAt: null,
    };
    writeFallback(next);
    return next;
  }
  const db = await openIndexedDb();
  const tx = db.transaction(
    [STORE_ENTRIES, STORE_DAILY, STORE_LABELS, STORE_CONTACTS, STORE_META],
    'readwrite'
  );
  tx.objectStore(STORE_ENTRIES).clear();
  tx.objectStore(STORE_DAILY).clear();
  tx.objectStore(STORE_LABELS).clear();
  tx.objectStore(STORE_CONTACTS).clear();
  tx.objectStore(STORE_META).clear();

  for (const lbl of defaultLabels) tx.objectStore(STORE_LABELS).put(lbl);
  tx.objectStore(STORE_META).put({ key: 'initialized', value: true });
  await txDone(tx);

  return {
    entries: [],
    dailyRecords: {},
    labels: defaultLabels,
    whatsappContacts: [],
    language: 'en',
    lastBackupAt: null,
  };
}
