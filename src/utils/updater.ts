import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

export const GITHUB_OWNER = 'fayazjamali';
export const GITHUB_REPO = 'RozKhata';
export const GITHUB_REPO_PATH = `${GITHUB_OWNER}/${GITHUB_REPO}`;
export const RAW_VERSION_JSON_URL = `https://raw.githubusercontent.com/${GITHUB_REPO_PATH}/main/version.json`;
export const LATEST_RELEASE_API = `https://api.github.com/repos/${GITHUB_REPO_PATH}/releases/latest`;
export const LATEST_VERSION_ASSET_URL = `https://github.com/${GITHUB_REPO_PATH}/releases/latest/download/version.json`;

// Separate OTA metadata keys — never touch RozKhata's IndexedDB or ledger storage!
export const BUNDLE_VERSION_STORAGE_KEY = 'dailyhisaab_bundle_version';
export const ACTIVE_BUNDLE_ID_KEY = 'dailyhisaab_active_bundle_id';
export const PREV_BUNDLE_VERSION_KEY = 'dailyhisaab_prev_bundle_version';
export const PREV_BUNDLE_ID_KEY = 'dailyhisaab_prev_bundle_id';

export const BUILTIN_APP_VERSION =
  (import.meta.env.VITE_APP_VERSION as string | undefined)?.trim().replace(/^v/i, '') || '1.0.3';

export interface OtaUpdateInfo {
  version: string;
  notes: string[];
  url: string;
  checksum?: string;
  sizeBytes?: number;
  releaseUrl?: string;
}

export interface BundleState {
  currentVersion: string;
  currentBundleId: string; // 'builtin' or Capacitor bundle id
  previousVersion: string | null;
  previousBundleId: string | null; // 'builtin' or Capacitor bundle id
  canRollback: boolean;
  isNative: boolean;
}

interface VersionJsonPayload {
  version?: string;
  notes?: string[] | string;
  url?: string;
  checksum?: string;
  sizeBytes?: number;
  size?: number;
  releaseUrl?: string;
}

interface GitHubReleaseAsset {
  name: string;
  size?: number;
  digest?: string; // e.g. "sha256:abcdef..."
  browser_download_url: string;
}

interface GitHubReleaseResponse {
  tag_name?: string;
  html_url?: string;
  body?: string;
  assets?: GitHubReleaseAsset[];
}

export function normalizeVersion(v: string): string {
  return v.trim().replace(/^v/i, '');
}

export function formatVersionTag(v: string): string {
  const clean = normalizeVersion(v);
  return clean ? `v${clean}` : 'v1.0.3';
}

export function formatDownloadSize(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024 * 1024) {
    const kb = bytes / 1024;
    return `${kb < 100 ? kb.toFixed(1) : Math.round(kb)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function normalizeSha256(raw?: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw.trim().replace(/^sha256:/i, '').toLowerCase();
  if (/^[a-f0-9]{64}$/.test(cleaned)) return cleaned;
  return undefined;
}

/**
 * Compares numeric dot-separated semver strings (e.g. "1.0.12" > "1.0.9").
 * Returns > 0 if remote is newer than current, 0 if equal, < 0 if older.
 */
export function compareVersions(remote: string, current: string): number {
  const parse = (v: string) =>
    normalizeVersion(v)
      .split(/[^0-9]+/)
      .filter(Boolean)
      .map((n) => parseInt(n, 10) || 0);

  const r = parse(remote);
  const c = parse(current);
  if (r.length === 0 || c.length === 0) {
    return normalizeVersion(remote) === normalizeVersion(current) ? 0 : 1;
  }
  const maxLen = Math.max(r.length, c.length);
  for (let i = 0; i < maxLen; i += 1) {
    const rv = r[i] ?? 0;
    const cv = c[i] ?? 0;
    if (rv > cv) return 1;
    if (rv < cv) return -1;
  }
  return 0;
}

function readKey(key: string): string | null {
  try {
    const val = localStorage.getItem(key)?.trim();
    return val || null;
  } catch {
    return null;
  }
}

function writeKey(key: string, value: string | null): void {
  try {
    if (value === null || value === '') localStorage.removeItem(key);
    else localStorage.setItem(key, value.trim());
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function getCurrentBundleVersion(): string {
  const stored = readKey(BUNDLE_VERSION_STORAGE_KEY);
  if (stored) {
    return compareVersions(BUILTIN_APP_VERSION, stored) > 0
      ? BUILTIN_APP_VERSION
      : normalizeVersion(stored);
  }
  return BUILTIN_APP_VERSION;
}

export function isNativeUpdaterAvailable(): boolean {
  return Capacitor.isNativePlatform();
}

function normalizeNotes(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof raw === 'string' && raw.trim()) {
    return raw
      .split(/\r?\n/)
      .map((line) => line.replace(/^[-*•]\s*/, '').trim())
      .filter(Boolean);
  }
  return [];
}

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 15000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function clearLingeringServiceWorkers(): Promise<void> {
  if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) return;
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    // Non-fatal
  }
}

/**
 * Converts low-level native download errors into clear, actionable messages.
 */
export function describeUpdateError(err: unknown, isUrdu: boolean): string {
  const msg = String(err instanceof Error ? err.message : err ?? '').toLowerCase();
  if (msg.includes('cancel')) {
    return isUrdu ? 'Update download cancel kar diya gaya.' : 'Update download cancelled.';
  }
  if (msg.includes('checksum')) {
    return isUrdu
      ? 'Is update mein security checksum missing hai. Direct APK download karein ya dobara try karein.'
      : 'Update verification checksum is missing or invalid. Retry or download APK directly.';
  }
  if (msg.includes('insufficient_disk_space') || msg.includes('space')) {
    return isUrdu
      ? 'Phone mein storage kam hai. Thori jagah khali kar ke dobara try karein.'
      : 'Not enough storage space on your phone to download this update.';
  }
  if (msg.includes('stall') || msg.includes('timeout') || msg.includes('abort')) {
    return isUrdu
      ? 'Download ruk gaya tha (slow net). Retry dabayein ya neeche se APK download karein.'
      : 'Download stalled on slow connection. Tap Retry or download APK directly below.';
  }
  if (msg.includes('network') || msg.includes('connect') || msg.includes('resolve')) {
    return isUrdu
      ? 'Internet connect nahi ho raha. Wi-Fi ya Mobile Data check karein.'
      : 'Could not reach GitHub. Please check Wi-Fi or mobile data and retry.';
  }
  return isUrdu
    ? 'Update download nahi hua. Retry dabayein ya APK direct install karein.'
    : `Download failed (${String(err instanceof Error ? err.message : 'network error').slice(0, 72)}). Tap Retry.`;
}

/**
 * Self-hosted OTA UpdateService powered by GitHub Releases & @capgo/capacitor-updater.
 */
export const UpdateService = {
  async notifyAppReady(): Promise<BundleState> {
    if (Capacitor.isNativePlatform()) {
      await clearLingeringServiceWorkers();
      try {
        await CapacitorUpdater.notifyAppReady();
      } catch {
        // Never block app startup
      }

      try {
        const current = await CapacitorUpdater.current();
        const activeId = current?.bundle?.id || 'builtin';
        const activeVer = current?.bundle?.version?.trim();
        writeKey(ACTIVE_BUNDLE_ID_KEY, activeId);

        if (activeId !== 'builtin' && activeVer && activeVer !== 'builtin') {
          writeKey(BUNDLE_VERSION_STORAGE_KEY, normalizeVersion(activeVer));
          if (!readKey(PREV_BUNDLE_ID_KEY)) {
            writeKey(PREV_BUNDLE_ID_KEY, 'builtin');
            writeKey(PREV_BUNDLE_VERSION_KEY, BUILTIN_APP_VERSION);
          }
        } else {
          writeKey(BUNDLE_VERSION_STORAGE_KEY, BUILTIN_APP_VERSION);
        }
      } catch {
        writeKey(BUNDLE_VERSION_STORAGE_KEY, getCurrentBundleVersion());
      }
    } else {
      const stored = readKey(BUNDLE_VERSION_STORAGE_KEY);
      if (!stored || compareVersions(BUILTIN_APP_VERSION, stored) > 0) {
        writeKey(BUNDLE_VERSION_STORAGE_KEY, BUILTIN_APP_VERSION);
      }
    }

    return UpdateService.getBundleState();
  },

  async getBundleState(): Promise<BundleState> {
    const isNative = Capacitor.isNativePlatform();
    let currentBundleId = readKey(ACTIVE_BUNDLE_ID_KEY) || 'builtin';
    let currentVersion = getCurrentBundleVersion();
    let previousBundleId = readKey(PREV_BUNDLE_ID_KEY);
    let previousVersion = readKey(PREV_BUNDLE_VERSION_KEY);

    if (isNative) {
      try {
        const [curRes, listRes] = await Promise.all([
          CapacitorUpdater.current(),
          CapacitorUpdater.list(),
        ]);
        const curBundle = curRes?.bundle;
        if (curBundle) {
          currentBundleId = curBundle.id || 'builtin';
          if (currentBundleId !== 'builtin' && curBundle.version && curBundle.version !== 'builtin') {
            currentVersion = normalizeVersion(curBundle.version);
          } else {
            currentVersion = BUILTIN_APP_VERSION;
          }
        }

        const downloadedBundles = (listRes?.bundles ?? []).filter(
          (b) => b.id && b.id !== 'builtin' && b.id !== currentBundleId && b.status !== 'error'
        );

        if (previousBundleId && previousBundleId !== 'builtin') {
          const found = downloadedBundles.find((b) => b.id === previousBundleId);
          if (!found) {
            previousBundleId = null;
            previousVersion = null;
          } else if (found.version) {
            previousVersion = normalizeVersion(found.version);
          }
        }

        if (!previousBundleId && currentBundleId !== 'builtin') {
          if (downloadedBundles.length > 0) {
            const latestPrior = downloadedBundles[downloadedBundles.length - 1];
            previousBundleId = latestPrior.id;
            previousVersion = latestPrior.version ? normalizeVersion(latestPrior.version) : BUILTIN_APP_VERSION;
          } else {
            previousBundleId = 'builtin';
            previousVersion = BUILTIN_APP_VERSION;
          }
        }
      } catch {
        // Keep cached metadata cleanly
      }
    }

    const canRollback = isNative && currentBundleId !== 'builtin';

    return {
      currentVersion,
      currentBundleId,
      previousVersion: previousVersion ? normalizeVersion(previousVersion) : null,
      previousBundleId,
      canRollback,
      isNative,
    };
  },

  /**
   * Checks GitHub Releases API + release version.json + raw main version.json.
   */
  async checkForUpdates(): Promise<OtaUpdateInfo | null> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return null;
    }

    let remoteVersion = '';
    let notes: string[] = [];
    let zipUrl = '';
    let checksum: string | undefined;
    let sizeBytes: number | undefined;
    let releaseUrl: string | undefined;

    // 1. Primary: GitHub Releases latest API
    try {
      const relRes = await fetchWithTimeout(
        `${LATEST_RELEASE_API}?t=${Date.now()}`,
        {
          headers: { Accept: 'application/vnd.github+json' },
          cache: 'no-store',
        },
        15000
      );
      if (relRes.ok) {
        const release = (await relRes.json()) as GitHubReleaseResponse;
        const assets = Array.isArray(release.assets) ? release.assets : [];
        if (release.tag_name) remoteVersion = normalizeVersion(release.tag_name);
        if (release.html_url) releaseUrl = release.html_url;
        if (release.body) notes = normalizeNotes(release.body);

        const zipAsset = assets.find((a) => a.name === 'update.zip' || a.name === 'dist.zip');
        if (zipAsset) {
          zipUrl = zipAsset.browser_download_url;
          if (typeof zipAsset.size === 'number' && zipAsset.size > 0) sizeBytes = zipAsset.size;
          checksum = normalizeSha256(zipAsset.digest);
        }

        const verAsset = assets.find((a) => a.name === 'version.json');
        if (verAsset && (!checksum || !sizeBytes || notes.length === 0)) {
          try {
            const vaRes = await fetchWithTimeout(verAsset.browser_download_url, { cache: 'no-store' }, 12000);
            if (vaRes.ok) {
              const vp = (await vaRes.json()) as VersionJsonPayload;
              if (!remoteVersion && vp.version) remoteVersion = normalizeVersion(String(vp.version));
              if (!checksum) checksum = normalizeSha256(vp.checksum);
              if (!sizeBytes && typeof (vp.sizeBytes ?? vp.size) === 'number') {
                sizeBytes = vp.sizeBytes ?? vp.size;
              }
              if (notes.length === 0) notes = normalizeNotes(vp.notes);
              if (!zipUrl && vp.url) zipUrl = String(vp.url).trim();
            }
          } catch {
            // Optional enrichment failed
          }
        }
      }
    } catch {
      // Fall through to raw version.json
    }

    // 2. Fallback: raw version.json from main branch
    if (!remoteVersion || !zipUrl || !checksum) {
      try {
        const res = await fetchWithTimeout(`${RAW_VERSION_JSON_URL}?t=${Date.now()}`, { cache: 'no-store' }, 12000);
        if (res.ok) {
          const payload = (await res.json()) as VersionJsonPayload;
          if (!remoteVersion && payload.version) remoteVersion = normalizeVersion(String(payload.version));
          if (notes.length === 0) notes = normalizeNotes(payload.notes);
          if (!zipUrl && payload.url) zipUrl = String(payload.url).trim();
          if (!checksum) checksum = normalizeSha256(payload.checksum);
          if (!sizeBytes && typeof (payload.sizeBytes ?? payload.size) === 'number') {
            sizeBytes = payload.sizeBytes ?? payload.size;
          }
          if (!releaseUrl && payload.releaseUrl) releaseUrl = String(payload.releaseUrl).trim();
        }
      } catch {
        // Offline or unreachable
      }
    }

    // 3. Final fallback: release asset version.json
    if (!checksum && remoteVersion) {
      try {
        const res = await fetchWithTimeout(`${LATEST_VERSION_ASSET_URL}?t=${Date.now()}`, { cache: 'no-store' }, 12000);
        if (res.ok) {
          const payload = (await res.json()) as VersionJsonPayload;
          checksum = normalizeSha256(payload.checksum);
          if (!sizeBytes && typeof (payload.sizeBytes ?? payload.size) === 'number') {
            sizeBytes = payload.sizeBytes ?? payload.size;
          }
        }
      } catch {
        // Ignore
      }
    }

    if (!remoteVersion) return null;

    if (!zipUrl) {
      const tag = formatVersionTag(remoteVersion);
      zipUrl = `https://github.com/${GITHUB_REPO_PATH}/releases/download/${tag}/update.zip`;
    }

    if (!releaseUrl) {
      releaseUrl = `https://github.com/${GITHUB_REPO_PATH}/releases/tag/${formatVersionTag(remoteVersion)}`;
    }

    const currentVersion = getCurrentBundleVersion();
    if (compareVersions(remoteVersion, currentVersion) > 0) {
      return {
        version: remoteVersion,
        notes: notes.length > 0 ? notes : [`RozKhata ${formatVersionTag(remoteVersion)} improvements.`],
        url: zipUrl,
        checksum,
        sizeBytes,
        releaseUrl,
      };
    }

    return null;
  },

  async cleanupStuckBundles(): Promise<void> {
    if (!Capacitor.isNativePlatform()) return;
    try {
      const cur = await CapacitorUpdater.current();
      const curId = cur?.bundle?.id || 'builtin';
      const list = await CapacitorUpdater.list();
      for (const b of list?.bundles ?? []) {
        if (!b.id || b.id === 'builtin' || b.id === curId) continue;
        if (b.status === 'downloading' || b.status === 'error' || b.status === 'deleted') {
          await CapacitorUpdater.delete({ id: b.id }).catch(() => undefined);
        }
      }
    } catch {
      // Non-fatal
    }
  },

  /**
   * Downloads update.zip cleanly with stall detection, failed-event tracking,
   * and optional cancellation so downloads NEVER remain stuck at 5%.
   */
  async downloadAndApply(
    update: OtaUpdateInfo,
    onProgress?: (percent: number) => void,
    options?: { applyImmediately?: boolean; signal?: AbortSignal }
  ): Promise<{ bundleId: string; version: string }> {
    if (!Capacitor.isNativePlatform()) {
      throw new Error('Live OTA updates apply inside the installed Android APK.');
    }

    const targetVersion = normalizeVersion(update.version);

    // Clean any previously aborted/stuck downloads before starting
    await UpdateService.cleanupStuckBundles();

    let checksum = normalizeSha256(update.checksum);
    if (!checksum) {
      const fresh = await UpdateService.checkForUpdates();
      checksum = normalizeSha256(fresh?.checksum);
      if (fresh?.sizeBytes && !update.sizeBytes) update.sizeBytes = fresh.sizeBytes;
    }
    if (!checksum) {
      throw new Error('Checksum required for secure OTA download.');
    }

    // Check if this version was already cleanly downloaded & waiting
    try {
      const existingList = await CapacitorUpdater.list();
      const alreadyReady = (existingList?.bundles ?? []).find(
        (b) => b.version === targetVersion && (b.status === 'success' || b.status === 'pending')
      );
      if (alreadyReady?.id) {
        onProgress?.(100);
        if (options?.applyImmediately !== false) {
          await UpdateService.applyDownloadedBundle(alreadyReady.id, targetVersion);
        }
        return { bundleId: alreadyReady.id, version: targetVersion };
      }
    } catch {
      // Proceed with fresh download
    }

    const handles: Array<{ remove: () => Promise<void> }> = [];
    let stallTimer: ReturnType<typeof setTimeout> | null = null;

    const resetStallTimer = (rejectFn: (e: Error) => void) => {
      if (stallTimer) clearTimeout(stallTimer);
      stallTimer = setTimeout(() => {
        rejectFn(new Error('Download stalled — connection timeout'));
      }, 35000);
    };

    try {
      const downloadPromise = new Promise<{ id: string }>((resolve, reject) => {
        let settled = false;
        const fail = (err: Error) => {
          if (settled) return;
          settled = true;
          if (stallTimer) clearTimeout(stallTimer);
          void UpdateService.cleanupStuckBundles();
          reject(err);
        };

        if (options?.signal) {
          if (options.signal.aborted) {
            fail(new Error('cancelled'));
            return;
          }
          options.signal.addEventListener('abort', () => fail(new Error('cancelled')), { once: true });
        }

        resetStallTimer(fail);

        void CapacitorUpdater.addListener('download', (event) => {
          if (settled) return;
          resetStallTimer(fail);
          onProgress?.(Math.max(0, Math.min(100, Math.round(event.percent ?? 0))));
        }).then((h) => handles.push(h));

        void CapacitorUpdater.addListener('downloadFailed', (event) => {
          fail(new Error(`Download failed for ${event.version || targetVersion}`));
        }).then((h) => handles.push(h));

        CapacitorUpdater.download({
          url: update.url,
          version: targetVersion,
          checksum,
        })
          .then((bundle) => {
            if (settled) return;
            settled = true;
            if (stallTimer) clearTimeout(stallTimer);
            resolve(bundle);
          })
          .catch((err) => {
            fail(err instanceof Error ? err : new Error(String(err)));
          });
      });

      const bundle = await downloadPromise;
      onProgress?.(100);

      if (options?.applyImmediately !== false) {
        await UpdateService.applyDownloadedBundle(bundle.id, targetVersion);
      }
      return { bundleId: bundle.id, version: targetVersion };
    } finally {
      if (stallTimer) clearTimeout(stallTimer);
      await Promise.all(handles.map((h) => h.remove().catch(() => undefined)));
    }
  },

  async applyDownloadedBundle(bundleId: string, version?: string): Promise<void> {
    if (!Capacitor.isNativePlatform()) return;

    let priorId = 'builtin';
    let priorVersion = getCurrentBundleVersion();
    try {
      const cur = await CapacitorUpdater.current();
      if (cur?.bundle?.id && cur.bundle.id !== bundleId) priorId = cur.bundle.id;
      if (priorId !== 'builtin' && cur?.bundle?.version && cur.bundle.version !== 'builtin') {
        priorVersion = normalizeVersion(cur.bundle.version);
      }
    } catch {
      priorId = readKey(ACTIVE_BUNDLE_ID_KEY) || 'builtin';
    }

    await clearLingeringServiceWorkers();
    await CapacitorUpdater.set({ id: bundleId });

    // Record bundle metadata only once set() succeeds
    writeKey(PREV_BUNDLE_ID_KEY, priorId);
    writeKey(PREV_BUNDLE_VERSION_KEY, priorVersion);
    writeKey(ACTIVE_BUNDLE_ID_KEY, bundleId);
    if (version) {
      writeKey(BUNDLE_VERSION_STORAGE_KEY, normalizeVersion(version));
    }
  },

  async rollbackToPrevious(): Promise<{ restoredVersion: string }> {
    if (!Capacitor.isNativePlatform()) {
      throw new Error('Rollback is only available inside the installed Android APK.');
    }

    await clearLingeringServiceWorkers();

    const state = await UpdateService.getBundleState();
    const faultyId = state.currentBundleId;

    if (faultyId === 'builtin') {
      throw new Error('Already running the built-in APK version.');
    }

    const targetId = state.previousBundleId;
    const restoredVersion = state.previousVersion || BUILTIN_APP_VERSION;

    if (targetId && targetId !== 'builtin') {
      await CapacitorUpdater.set({ id: targetId });
      writeKey(ACTIVE_BUNDLE_ID_KEY, targetId);
      writeKey(BUNDLE_VERSION_STORAGE_KEY, restoredVersion);
    } else {
      await CapacitorUpdater.reset();
      writeKey(ACTIVE_BUNDLE_ID_KEY, 'builtin');
      writeKey(BUNDLE_VERSION_STORAGE_KEY, BUILTIN_APP_VERSION);
    }

    writeKey(PREV_BUNDLE_ID_KEY, null);
    writeKey(PREV_BUNDLE_VERSION_KEY, null);

    if (faultyId && faultyId !== 'builtin') {
      try {
        await CapacitorUpdater.delete({ id: faultyId });
      } catch {
        // Non-fatal
      }
    }

    setTimeout(() => {
      window.location.reload();
    }, 350);

    return { restoredVersion };
  },
};

export const notifyAppReadyAndSyncVersion = UpdateService.notifyAppReady;
export const checkForOtaUpdate = UpdateService.checkForUpdates;
export const downloadAndApplyOtaUpdate = UpdateService.downloadAndApply;
