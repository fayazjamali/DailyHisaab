import { Capacitor, registerPlugin } from '@capacitor/core';
import { downloadFile, shareFileOrDownload } from './format';

export const DATA_FOLDER_LABEL = 'Documents/RozKhata Data';
export const DATA_FILE_NAME = 'rozkhata-data.json';

interface RozKhataStorageNative {
  getFolderInfo(): Promise<{
    folderPath: string;
    dataFile: string;
    humanPath: string;
    linked: boolean;
    linkedUri?: string | null;
  }>;
  syncDataFile(options: { content: string; filename?: string }): Promise<{
    success: boolean;
    filename: string;
    location: string;
    linkedFolder: boolean;
    sizeBytes: number;
  }>;
  exportFile(options: { content: string; filename: string; mimeType: string }): Promise<{
    success: boolean;
    filename: string;
    location: string;
    linkedFolder: boolean;
    sizeBytes: number;
  }>;
  shareFile(options: {
    content: string;
    filename: string;
    mimeType: string;
    title: string;
  }): Promise<{
    success: boolean;
    location: string;
  }>;
  readDataFile(options?: { filename?: string }): Promise<{
    found: boolean;
    filename?: string;
    source?: string;
    content?: string;
  }>;
  linkDataFolder(): Promise<{
    linked: boolean;
    uri?: string;
    hasExistingData?: boolean;
    content?: string;
  }>;
  pickJsonFile(): Promise<{
    picked: boolean;
    cancelled?: boolean;
    filename?: string;
    content?: string;
  }>;
}

const RozKhataStorage = registerPlugin<RozKhataStorageNative>('RozKhataStorage');

export function isNativeAndroidStorage(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export interface FolderSyncInfo {
  folderPath: string;
  dataFile: string;
  humanPath: string;
  linked: boolean;
  isNative: boolean;
}

export async function getStorageFolderInfo(): Promise<FolderSyncInfo> {
  if (isNativeAndroidStorage()) {
    try {
      const info = await RozKhataStorage.getFolderInfo();
      return {
        folderPath: info.folderPath || DATA_FOLDER_LABEL,
        dataFile: info.dataFile || DATA_FILE_NAME,
        humanPath: info.humanPath || `Internal Storage → Documents → RozKhata Data → ${DATA_FILE_NAME}`,
        linked: Boolean(info.linked),
        isNative: true,
      };
    } catch {
      // Fallback
    }
  }
  return {
    folderPath: DATA_FOLDER_LABEL,
    dataFile: DATA_FILE_NAME,
    humanPath: `Internal Storage → Documents → RozKhata Data → ${DATA_FILE_NAME}`,
    linked: false,
    isNative: false,
  };
}

/**
 * Continuously keeps Documents/RozKhata Data/rozkhata-data.json updated offline on Android.
 */
export async function autoSyncDataFile(
  jsonContent: string
): Promise<{ ok: boolean; location: string; sizeBytes: number; linkedFolder: boolean; error?: string } | null> {
  if (!isNativeAndroidStorage()) return null;
  try {
    const res = await RozKhataStorage.syncDataFile({
      content: jsonContent,
      filename: DATA_FILE_NAME,
    });
    return {
      ok: Boolean(res.success),
      location: res.location,
      sizeBytes: res.sizeBytes,
      linkedFolder: res.linkedFolder,
    };
  } catch (err) {
    return {
      ok: false,
      location: '',
      sizeBytes: 0,
      linkedFolder: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Attempts to read rozkhata-data.json from Linked Folder, Documents/RozKhata Data, or Download/RozKhata.
 */
export async function readAutoBackupFile(): Promise<{
  found: boolean;
  content?: string;
  source?: string;
  filename?: string;
}> {
  if (!isNativeAndroidStorage()) return { found: false };
  try {
    return await RozKhataStorage.readDataFile({ filename: DATA_FILE_NAME });
  } catch {
    return { found: false };
  }
}

export async function linkRozKhataDataFolder(): Promise<{
  linked: boolean;
  hasExistingData?: boolean;
  content?: string;
}> {
  if (!isNativeAndroidStorage()) return { linked: false };
  try {
    return await RozKhataStorage.linkDataFolder();
  } catch {
    return { linked: false };
  }
}

export async function pickNativeJsonFile(): Promise<{
  picked: boolean;
  cancelled?: boolean;
  error?: string;
  filename?: string;
  content?: string;
}> {
  if (!isNativeAndroidStorage()) return { picked: false };
  try {
    return await RozKhataStorage.pickJsonFile();
  } catch (err) {
    return {
      picked: false,
      cancelled: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Exports JSON or CSV reliably on BOTH Android APK and Web browsers.
 */
export async function saveExportFile(
  content: string,
  filename: string,
  mimeType: string
): Promise<{ method: 'download' | 'share'; location: string }> {
  const cleanMime = mimeType.split(';')[0].trim() || 'application/octet-stream';
  if (isNativeAndroidStorage()) {
    let exportErr: unknown = null;
    try {
      const res = await RozKhataStorage.exportFile({ content, filename, mimeType: cleanMime });
      if (res.success) {
        return { method: 'download', location: res.location };
      }
    } catch (err) {
      exportErr = err;
    }

    // Native share sheet fallback inside Android APK (never use blob:<a download> in Capacitor WebView)
    try {
      const shared = await RozKhataStorage.shareFile({
        content,
        filename,
        mimeType: cleanMime,
        title: filename,
      });
      if (shared.success) {
        return { method: 'share', location: shared.location };
      }
    } catch {
      // Throw original export error if share also fails
    }
    throw exportErr instanceof Error ? exportErr : new Error('Could not save backup file on device.');
  }

  downloadFile(content, filename, mimeType);
  return {
    method: 'download',
    location: `Device → Files → Downloads → ${filename}`,
  };
}

/**
 * Shares a backup file via Android FileProvider chooser (or Web Share API / download on web).
 */
export async function shareExportFile(
  content: string,
  filename: string,
  mimeType: string,
  title: string
): Promise<{ method: 'share' | 'download'; location: string }> {
  const cleanMime = mimeType.split(';')[0].trim() || 'application/octet-stream';
  if (isNativeAndroidStorage()) {
    const res = await RozKhataStorage.shareFile({ content, filename, mimeType: cleanMime, title });
    return {
      method: 'share',
      location: res.location || `Internal Storage → Documents → RozKhata Data → ${filename}`,
    };
  }
  const actual = await shareFileOrDownload(content, filename, mimeType, title);
  return {
    method: actual,
    location:
      actual === 'share'
        ? 'Saved wherever you shared it (Google Drive, WhatsApp, or Files app).'
        : `Device → Files → Downloads → ${filename}`,
  };
}
