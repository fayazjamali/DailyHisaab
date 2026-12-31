import React from 'react';
import {
  CheckCircle2,
  DownloadCloud,
  ExternalLink,
  Loader2,
  Minimize2,
  RefreshCw,
  ShieldCheck,
  Wifi,
  X,
} from 'lucide-react';
import { useHisaab } from '../context/HisaabContext';
import {
  OtaUpdateInfo,
  formatDownloadSize,
  formatVersionTag,
  isNativeUpdaterAvailable,
} from '../utils/updater';

export type OtaDownloadPhase = 'idle' | 'downloading' | 'ready' | 'applying' | 'error';

interface UpdateModalProps {
  update: OtaUpdateInfo;
  phase: OtaDownloadPhase;
  percent: number;
  errorText: string;
  onStartDownload: () => void;
  onCancelDownload: () => void;
  onApplyReady: () => void;
  onMinimize: () => void;
  onClose: () => void;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  update,
  phase,
  percent,
  errorText,
  onStartDownload,
  onCancelDownload,
  onApplyReady,
  onMinimize,
  onClose,
}) => {
  const { language, showToast } = useHisaab();
  const isUrdu = language === 'ur_roman';
  const versionTag = formatVersionTag(update.version);
  const sizeLabel = formatDownloadSize(update.sizeBytes);
  const downloadedBytes = update.sizeBytes ? Math.round((update.sizeBytes * percent) / 100) : undefined;
  const downloadedLabel = formatDownloadSize(downloadedBytes);

  const handleUpdateClick = () => {
    if (!isNativeUpdaterAvailable()) {
      showToast(
        isUrdu
          ? 'Web preview: latest update GitHub par tayar hai (APK mein download hota hai).'
          : 'Web preview: live OTA downloads run inside the installed Android APK.',
        'info'
      );
      if (update.releaseUrl) {
        window.open(update.releaseUrl, '_blank', 'noopener,noreferrer');
      }
      return;
    }
    onStartDownload();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141518]/50 p-4 backdrop-blur-[3px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ota-update-title"
      onClick={() => {
        if (phase === 'downloading') onMinimize();
        else if (phase === 'idle' || phase === 'error' || phase === 'ready') onClose();
      }}
    >
      <div
        className="w-full max-w-[390px] overflow-hidden rounded-[26px] border border-[#E6E8EE] bg-white shadow-2xl animate-pop-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Clean Minimalist Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#EEF0F4] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#CEF560] text-[#141518]">
              {phase === 'downloading' || phase === 'applying' ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <DownloadCloud className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2 id="ota-update-title" className="text-[16px] font-bold leading-tight text-[#141518]">
                {phase === 'ready'
                  ? isUrdu
                    ? `Update Tayar Hai (${versionTag})`
                    : `Ready to Install (${versionTag})`
                  : isUrdu
                    ? `Update Available (${versionTag})`
                    : `Update Available (${versionTag})`}
              </h2>
              <p className="mt-0.5 text-[11.5px] font-medium text-neutral-500">
                {phase === 'downloading'
                  ? `${percent}%${downloadedLabel && sizeLabel ? ` · ${downloadedLabel} / ${sizeLabel}` : ''}`
                  : phase === 'applying'
                    ? isUrdu
                      ? 'Update lag raha hai...'
                      : 'Applying update & reloading...'
                    : phase === 'ready'
                      ? isUrdu
                        ? 'Download mukammal ho gaya'
                        : 'Downloaded cleanly'
                      : sizeLabel
                        ? `Download size: ${sizeLabel}`
                        : 'Compact RozKhata update'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={phase === 'downloading' ? onMinimize : onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F6F8] text-neutral-500 hover:bg-neutral-200 hover:text-[#141518]"
            aria-label={phase === 'downloading' ? 'Minimize' : 'Close'}
          >
            {phase === 'downloading' ? <Minimize2 className="h-4 w-4" /> : <X className="h-4 w-4" />}
          </button>
        </div>

        {/* Body */}
        <div className="space-y-3.5 px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            {sizeLabel && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F5F6F8] px-2.5 py-1 text-[11px] font-bold text-[#141518]">
                <DownloadCloud className="h-3.5 w-3.5 text-emerald-600" />
                {sizeLabel}
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
              <Wifi className="h-3.5 w-3.5" />
              {isUrdu ? 'Slow Wi-Fi / Data ready' : 'Slow Wi-Fi & background safe'}
            </span>
          </div>

          {update.notes.length > 0 && (
            <div className="rounded-2xl border border-[#EAECEF] bg-[#F8F9FB] p-3.5">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-neutral-400">
                {isUrdu ? 'Kya Naya Hai' : "What's New"}
              </p>
              <ul className="mt-2 max-h-40 space-y-1.5 overflow-y-auto">
                {update.notes.map((note, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs leading-relaxed text-neutral-700">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex items-center gap-2 rounded-xl bg-emerald-50/70 px-3 py-2 text-[11.5px] font-medium text-emerald-900">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              {isUrdu
                ? 'Aap ka saara data aur RozKhata Data folder mehfooz rahega.'
                : 'All ledger entries & RozKhata Data backups stay completely safe.'}
            </span>
          </div>

          {(phase === 'downloading' || phase === 'applying' || phase === 'ready') && (
            <div className="space-y-1.5">
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EEF0F4]">
                <div
                  className="h-full rounded-full bg-[#141518] transition-all duration-300"
                  style={{ width: `${phase === 'applying' || phase === 'ready' ? 100 : Math.max(6, percent)}%` }}
                />
              </div>
              <p className="text-center text-[11px] font-semibold text-neutral-500 tabular-nums">
                {phase === 'applying'
                  ? isUrdu
                    ? 'App reload ho rahi hai...'
                    : 'Switching bundle & reloading...'
                  : phase === 'ready'
                    ? isUrdu
                      ? 'Install & Restart par click karein'
                      : 'Ready! Tap Install & Restart'
                    : isUrdu
                      ? 'Download chal raha hai — minimize ya cancel kar sakte hain.'
                      : 'Downloading — you can minimize or cancel anytime.'}
              </p>
            </div>
          )}

          {errorText && (
            <div className="space-y-2 rounded-xl bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-700">
              <p>{errorText}</p>
              {update.releaseUrl && (
                <a
                  href={update.releaseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[#141518] underline underline-offset-2"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {isUrdu ? 'GitHub se Direct APK Download Karein' : 'Download APK Directly from GitHub'}
                </a>
              )}
            </div>
          )}

          {/* Actions */}
          {phase === 'downloading' ? (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onCancelDownload}
                className="h-11 flex-1 rounded-2xl border border-[#E2E5EC] bg-white text-xs font-bold text-neutral-700 hover:bg-[#F5F6F8]"
              >
                {isUrdu ? 'Cancel' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={onMinimize}
                className="inline-flex h-11 flex-[1.6] items-center justify-center gap-1.5 rounded-2xl bg-[#141518] text-xs font-bold text-white hover:bg-neutral-800"
              >
                <Minimize2 className="h-3.5 w-3.5" />
                {isUrdu ? 'Background Mein Chalayein' : 'Run in Background'}
              </button>
            </div>
          ) : phase === 'ready' ? (
            <button
              type="button"
              onClick={onApplyReady}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[#141518] text-sm font-bold text-white hover:bg-neutral-800"
            >
              <RefreshCw className="h-4 w-4" />
              {isUrdu ? 'Install & Restart' : 'Install & Restart'}
            </button>
          ) : phase === 'applying' ? null : (
            <div className="space-y-2 pt-1">
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-11 flex-1 rounded-2xl border border-[#E2E5EC] bg-white text-sm font-semibold text-neutral-700 hover:bg-[#F5F6F8]"
                >
                  Later
                </button>
                <button
                  type="button"
                  onClick={handleUpdateClick}
                  className="inline-flex h-11 flex-[1.6] items-center justify-center gap-1.5 rounded-2xl bg-[#141518] text-sm font-bold text-white hover:bg-neutral-800"
                >
                  <RefreshCw className="h-4 w-4" />
                  {phase === 'error'
                    ? 'Retry'
                    : sizeLabel
                      ? `Update (${sizeLabel})`
                      : 'Update Now'}
                </button>
              </div>
              {update.releaseUrl && (
                <a
                  href={update.releaseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1 pt-0.5 text-[11px] font-semibold text-neutral-400 hover:text-neutral-700"
                >
                  <ExternalLink className="h-3 w-3" />
                  {isUrdu ? 'Ya browser se APK download karein' : 'Or download APK directly'}
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
