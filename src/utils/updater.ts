import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

export const GITHUB_OWNER = 'fayazjamali';
export const GITHUB_REPO = 'DailyHisaab';
export const GITHUB_REPO_PATH = `${GITHUB_OWNER}/${GITHUB_REPO}`;
export const RAW_VERSION_JSON_URL = `https://raw.githubusercontent.com/${GITHUB_REPO_PATH}/main/version.json`;
export const LATEST_RELEASE_API = `https://api.github.com/repos/${GITHUB_REPO_PATH}/releases/latest`;

// Separate OTA metadata keys — never touch DailyHisaab's IndexedDB or ledger storage!
export const BUNDLE_VERSION_STORAGE_KEY = 'dailyhisaab_bundle_version';
export const ACTIVE_BUNDLE_ID_KEY = 'dailyhisaab_active_bundle_id';
export const PREV_BUNDLE_VERSION_KEY = 'dailyhisaab_prev_bundle_version';
export const PREV_BUNDLE_ID_KEY = 'dailyhisaab_prev_bundle_id';

export const BUILTIN_APP_VERSION =
  (import.meta.env.VITE_APP_VERSION as string | undefined)?.trim().replace(/^v/i, '') || '1.0.0';

export interface OtaUpdateInfo {
  version: string;
  notes: string[];
  url: string;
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
  releaseUrl?: string;
}

interface GitHubReleaseAsset {
  name: string;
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
  return clean ? `v${clean}` : 'v1.0.0';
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

/**
 * Self-hosted OTA UpdateService powered by GitHub Releases & @capgo/capacitor-updater.
 * Never wipes or touches DailyHisaab's IndexedDB or localStorage ledger entries.
 */
export const UpdateService = {
  /**
   * Call immediately when the app mounts so @capgo/capacitor-updater marks the active
   * bundle as healthy and does not automatically roll back or crash-loop.
   */
  async notifyAppReady(): Promise<BundleState> {
    if (Capacitor.isNativePlatform()) {
      try {
        await CapacitorUpdater.notifyAppReady();
      } catch {
        // Never block app startup if native plugin call fails
      }

      try {
        const current = await CapacitorUpdater.current();
        const activeId = current?.bundle?.id || 'builtin';
        const activeVer = current?.bundle?.version?.trim();
        writeKey(ACTIVE_BUNDLE_ID_KEY, activeId);

        if (activeId !== 'builtin' && activeVer && activeVer !== 'builtin') {
          writeKey(BUNDLE_VERSION_STORAGE_KEY, normalizeVersion(activeVer));
          // Ensure user can always roll back at least to the built-in APK bundle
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

  /**
   * Returns current & previous saved bundle metadata for Settings UI.
   */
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
          (b) => b.id && b.id !== 'builtin' && b.id !== currentBundleId
        );

        // Validate saved previous bundle still exists on disk
        if (previousBundleId && previousBundleId !== 'builtin') {
          const found = downloadedBundles.find((b) => b.id === previousBundleId);
          if (!found) {
            previousBundleId = null;
            previousVersion = null;
          } else if (found.version) {
            previousVersion = normalizeVersion(found.version);
          }
        }

        // If running a downloaded OTA bundle and no previous saved bundle exists, offer built-in rollback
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
        // Keep cached localStorage state cleanly
      }
    }

    const canRollback =
      isNative &&
      currentBundleId !== 'builtin' &&
      Boolean(previousBundleId || currentBundleId !== 'builtin');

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
   * Fetches raw version.json from GitHub main (with fallback to Releases API).
   * Silently returns null when offline so the app never blocks.
   */
  async checkForUpdates(): Promise<OtaUpdateInfo | null> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return null;
    }

    let remoteVersion = '';
    let notes: string[] = [];
    let zipUrl = '';
    let releaseUrl: string | undefined;

    // 1. Primary: fetch raw version.json directly from GitHub repo main branch
    try {
      const res = await fetch(`${RAW_VERSION_JSON_URL}?t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (res.ok) {
        const payload = (await res.json()) as VersionJsonPayload;
        if (payload.version) remoteVersion = normalizeVersion(String(payload.version));
        notes = normalizeNotes(payload.notes);
        if (payload.url) zipUrl = String(payload.url).trim();
        if (payload.releaseUrl) releaseUrl = String(payload.releaseUrl).trim();
      }
    } catch {
      // Fall through to GitHub Releases API fallback
    }

    // 2. Fallback: GitHub Releases latest API (also provides update.zip asset URL if raw url omitted)
    if (!remoteVersion || !zipUrl) {
      try {
        const relRes = await fetch(LATEST_RELEASE_API, {
          headers: { Accept: 'application/vnd.github+json' },
          cache: 'no-store',
        });
        if (relRes.ok) {
          const release = (await relRes.json()) as GitHubReleaseResponse;
          const assets = Array.isArray(release.assets) ? release.assets : [];
          if (!remoteVersion && release.tag_name) {
            remoteVersion = normalizeVersion(release.tag_name);
          }
          if (!releaseUrl && release.html_url) {
            releaseUrl = release.html_url;
          }
          if (!zipUrl) {
            const zipAsset = assets.find(
              (a) => a.name === 'update.zip' || a.name === 'dist.zip'
            );
            if (zipAsset?.browser_download_url) {
              zipUrl = zipAsset.browser_download_url;
            }
          }
          if (notes.length === 0 && release.body) {
            notes = normalizeNotes(release.body);
          }
        }
      } catch {
        // Offline or rate-limited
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
        notes: notes.length > 0 ? notes : [`DailyHisaab ${formatVersionTag(remoteVersion)} improvements.`],
        url: zipUrl,
        releaseUrl,
      };
    }

    return null;
  },

  /**
   * Downloads update.zip, records current bundle as previous for safe rollback,
   * and switches via CapacitorUpdater.set({ id: bundle.id }) without touching user data.
   */
  async downloadAndApply(
    update: OtaUpdateInfo,
    onProgress?: (percent: number) => void
  ): Promise<void> {
    if (!Capacitor.isNativePlatform()) {
      throw new Error('Live OTA updates apply inside the installed Android APK.');
    }

    // Record currently running bundle so user can roll back later if needed
    let priorId = 'builtin';
    let priorVersion = getCurrentBundleVersion();
    try {
      const cur = await CapacitorUpdater.current();
      if (cur?.bundle?.id) priorId = cur.bundle.id;
      if (priorId !== 'builtin' && cur?.bundle?.version && cur.bundle.version !== 'builtin') {
        priorVersion = normalizeVersion(cur.bundle.version);
      }
    } catch {
      priorId = readKey(ACTIVE_BUNDLE_ID_KEY) || 'builtin';
    }

    let removeListener: (() => Promise<void>) | null = null;
    try {
      if (onProgress) {
        const handle = await CapacitorUpdater.addListener('download', (event) => {
          onProgress(Math.max(0, Math.min(100, Math.round(event.percent ?? 0))));
        });
        removeListener = () => handle.remove();
      }

      const bundle = await CapacitorUpdater.download({
        url: update.url,
        version: normalizeVersion(update.version),
      });

      writeKey(PREV_BUNDLE_ID_KEY, priorId);
      writeKey(PREV_BUNDLE_VERSION_KEY, priorVersion);
      writeKey(ACTIVE_BUNDLE_ID_KEY, bundle.id);
      writeKey(BUNDLE_VERSION_STORAGE_KEY, normalizeVersion(update.version));

      await CapacitorUpdater.set({ id: bundle.id });
    } finally {
      if (removeListener) {
        await removeListener().catch(() => undefined);
      }
    }
  },

  /**
   * Switches back to the previous saved bundle (or resets to the built-in APK bundle),
   * deletes the faulty downloaded bundle, and reloads cleanly.
   * Local IndexedDB and localStorage ledger entries stay completely untouched.
   */
  async rollbackToPrevious(): Promise<{ restoredVersion: string }> {
    if (!Capacitor.isNativePlatform()) {
      throw new Error('Rollback is only available inside the installed Android APK.');
    }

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

    // Clear previous pointer so user doesn't loop onto the deleted bundle
    writeKey(PREV_BUNDLE_ID_KEY, null);
    writeKey(PREV_BUNDLE_VERSION_KEY, null);

    // Delete the faulty downloaded bundle from disk
    if (faultyId && faultyId !== 'builtin') {
      try {
        await CapacitorUpdater.delete({ id: faultyId });
      } catch {
        // Non-fatal if OS/plugin already pruned the bundle
      }
    }

    // Ensure WebView reloads if native set()/reset() hasn't already restarted it
    setTimeout(() => {
      window.location.reload();
    }, 350);

    return { restoredVersion };
  },
};

// Named convenience exports
export const notifyAppReadyAndSyncVersion = UpdateService.notifyAppReady;
export const checkForOtaUpdate = UpdateService.checkForUpdates;
export const downloadAndApplyOtaUpdate = UpdateService.downloadAndApply;
