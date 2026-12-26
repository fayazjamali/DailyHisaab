import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

export const GITHUB_OWNER = 'fayazjamali';
export const GITHUB_REPO = 'DailyHisaab';
export const GITHUB_REPO_PATH = `${GITHUB_OWNER}/${GITHUB_REPO}`;
export const LATEST_RELEASE_API = `https://api.github.com/repos/${GITHUB_REPO_PATH}/releases/latest`;
export const BUNDLE_VERSION_STORAGE_KEY = 'dailyhisaab_bundle_version';
export const BUILTIN_APP_VERSION =
  (import.meta.env.VITE_APP_VERSION as string | undefined)?.trim() || 'v1.0.0';

export interface OtaUpdateInfo {
  version: string;
  url: string;
  releaseUrl?: string;
  notes?: string;
  publishedAt?: string;
}

interface GitHubReleaseAsset {
  name: string;
  browser_download_url: string;
}

interface GitHubReleaseResponse {
  tag_name?: string;
  html_url?: string;
  body?: string;
  published_at?: string;
  assets?: GitHubReleaseAsset[];
}

interface VersionJsonPayload {
  version?: string;
  url?: string;
  releaseUrl?: string;
  publishedAt?: string;
}

/**
 * Strips leading "v" and compares numeric dot-separated segments (e.g. v1.0.12 > v1.0.9).
 * Returns > 0 if remote is newer than current, 0 if equal, < 0 if older.
 */
export function compareVersions(remote: string, current: string): number {
  const clean = (v: string) =>
    v
      .trim()
      .replace(/^v/i, '')
      .split(/[^0-9]+/)
      .filter(Boolean)
      .map((n) => parseInt(n, 10) || 0);

  const r = clean(remote);
  const c = clean(current);
  if (r.length === 0 || c.length === 0) {
    return remote.trim() === current.trim() ? 0 : 1;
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

export function getCurrentBundleVersion(): string {
  try {
    const stored = localStorage.getItem(BUNDLE_VERSION_STORAGE_KEY)?.trim();
    if (stored) {
      return compareVersions(BUILTIN_APP_VERSION, stored) > 0 ? BUILTIN_APP_VERSION : stored;
    }
  } catch {
    // Ignore storage access errors
  }
  return BUILTIN_APP_VERSION;
}

export function setStoredBundleVersion(version: string): void {
  try {
    localStorage.setItem(BUNDLE_VERSION_STORAGE_KEY, version.trim());
  } catch {
    // Ignore storage errors
  }
}

export function isNativeUpdaterAvailable(): boolean {
  return Capacitor.isNativePlatform();
}

/**
 * Must be called immediately on app startup so @capgo/capacitor-updater marks the
 * active bundle as healthy and does not roll back after 10 seconds.
 */
export async function notifyAppReadyAndSyncVersion(): Promise<string> {
  let activeVersion = getCurrentBundleVersion();

  if (Capacitor.isNativePlatform()) {
    try {
      await CapacitorUpdater.notifyAppReady();
    } catch {
      // Never block app startup if native plugin call fails
    }

    try {
      const current = await CapacitorUpdater.current();
      const nativeVer = current?.bundle?.version?.trim();
      if (nativeVer && nativeVer !== 'builtin') {
        activeVersion = nativeVer;
        setStoredBundleVersion(nativeVer);
      } else {
        // Keep localStorage seeded with the baked-in APK version
        const stored = localStorage.getItem(BUNDLE_VERSION_STORAGE_KEY)?.trim();
        if (!stored || compareVersions(BUILTIN_APP_VERSION, stored) > 0) {
          setStoredBundleVersion(BUILTIN_APP_VERSION);
          activeVersion = BUILTIN_APP_VERSION;
        } else {
          activeVersion = stored;
        }
      }
    } catch {
      setStoredBundleVersion(activeVersion);
    }
  } else {
    // Seed version cleanly on web too
    setStoredBundleVersion(activeVersion);
  }

  return activeVersion;
}

/**
 * Checks GitHub Releases latest API for a newer web bundle (dist.zip / version.json).
 * Silently returns null if offline or unreachable so offline-first UX is never disrupted.
 */
export async function checkForOtaUpdate(): Promise<OtaUpdateInfo | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return null;
  }

  try {
    const res = await fetch(LATEST_RELEASE_API, {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store',
    });
    if (!res.ok) return null;

    const release = (await res.json()) as GitHubReleaseResponse;
    const assets = Array.isArray(release.assets) ? release.assets : [];

    let remoteVersion = release.tag_name?.trim() || '';
    let zipUrl =
      assets.find((a) => a.name === 'dist.zip')?.browser_download_url || '';
    let releaseUrl = release.html_url;
    let publishedAt = release.published_at;

    // If version.json asset exists, read it as authoritative metadata
    const versionJsonAsset = assets.find((a) => a.name === 'version.json');
    if (versionJsonAsset?.browser_download_url) {
      try {
        const vjRes = await fetch(versionJsonAsset.browser_download_url, {
          cache: 'no-store',
        });
        if (vjRes.ok) {
          const vj = (await vjRes.json()) as VersionJsonPayload;
          if (vj.version?.trim()) remoteVersion = vj.version.trim();
          if (vj.url?.trim()) zipUrl = vj.url.trim();
          if (vj.releaseUrl?.trim()) releaseUrl = vj.releaseUrl.trim();
          if (vj.publishedAt?.trim()) publishedAt = vj.publishedAt.trim();
        }
      } catch {
        // Fallback to GitHub Release API fields already captured above
      }
    }

    if (!remoteVersion || !zipUrl) return null;

    const currentVersion = getCurrentBundleVersion();
    if (compareVersions(remoteVersion, currentVersion) > 0) {
      return {
        version: remoteVersion,
        url: zipUrl,
        releaseUrl,
        notes: release.body?.trim() || undefined,
        publishedAt,
      };
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Downloads dist.zip from GitHub Releases and applies it via CapacitorUpdater.set()
 * without clearing localStorage or IndexedDB data.
 */
export async function downloadAndApplyOtaUpdate(
  update: OtaUpdateInfo,
  onProgress?: (percent: number) => void
): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    throw new Error('Live OTA updates apply inside the installed Android APK.');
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
      version: update.version,
      url: update.url,
    });

    setStoredBundleVersion(update.version);
    await CapacitorUpdater.set(bundle);
  } finally {
    if (removeListener) {
      await removeListener().catch(() => undefined);
    }
  }
}
