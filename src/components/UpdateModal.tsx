import React from 'react';
import {
  CheckCircle2,
  DownloadCloud,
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[3px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ota-update-title"
      onClick={() => {
        if (phase === 'downloading') onMinimize();
        else if (phase === 'idle' || phase === 'error' || phase === 'ready') onClose();
      }}
    >
      <div
        className="w-full max-w-[390px] overflow-hidden rounded-[28px] bg-white shadow-2xl animate-pop-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 bg-[#0E1614] px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400">
              {phase === 'downloading' || phase === 'applying' ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <DownloadCloud className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2 id="ota-update-title" className="text-[16px] font-bold leading-tight">
                {phase === 'ready'
                  ? isUrdu
                    ? `Update Tayar Hai (${versionTag})`
                    : `Ready to Install (${versionTag})`
                  : isUrdu
                    ? `Update Available (${versionTag})`
                    : `Update Available (${versionTag})`}
              </h2>
              <p className="mt-0.5 text-[11.5px] font-medium text-emerald-200/90">
                {phase === 'downloading'
                  ? `${percent}%${downloadedLabel && sizeLabel ? ` · ${downloadedLabel} / ${sizeLabel}` : ''}`
                  : phase === 'applying'
                    ? isUrdu
                      ? 'Update lag raha hai...'
                      : 'Applying update & reloading...'
                    : phase === 'ready'
                      ? isUrdu
                        ? 'Download mukammal ho gaya'
                        : 'Downloaded cleanly in background'
                      : sizeLabel
                        ? isUrdu
                          ? `Download size: ${sizeLabel}`
                          : `Download size: ${sizeLabel}`
                        : isUrdu
                          ? 'Chhota web update tayar hai'
                          : 'Compact RozKhata web update'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={phase === 'downloading' ? onMinimize : onClose}
            className="rounded-full p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label={phase === 'downloading' ? 'Minimize' : 'Close'}
          >
            {phase === 'downloading' ? <Minimize2 className="h-4 w-4" /> : <X className="h-4 w-4" />}
          </button>
        </div>

        {/* Body */}
        <div className="space-y-3.5 px-5 py-4">
          {/* Size & Slow-Network Friendly Pill */}
          <div className="flex flex-wrap items-center gap-2">
            {sizeLabel && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-800">
                <DownloadCloud className="h-3.5 w-3.5 text-emerald-600" />
                {sizeLabel}
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
              <Wifi className="h-3.5 w-3.5" />
              {isUrdu ? 'Slow Wi-Fi / Data aur background ready' : 'Slow Wi-Fi / Data & background safe'}
            </span>
          </div>

          {/* Release Notes */}
          {update.notes.length > 0 && (
            <div className="rounded-2xl bg-slate-50 p-3.5 ring-1 ring-slate-200/70">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                {isUrdu ? 'Kya Naya Hai' : "What's New"}
              </p>
              <ul className="mt-2 space-y-1.5">
                {update.notes.map((note, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs leading-relaxed text-slate-700">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Safe Data Assurance */}
          <div className="flex items-center gap-2 rounded-xl bg-emerald-50/80 px-3 py-2 text-[11.5px] font-medium text-emerald-900">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              {isUrdu
                ? 'Aap ka saara data aur RozKhata Data folder mehfooz rahega.'
                : 'All ledger entries & RozKhata Data backups stay completely safe.'}
            </span>
          </div>

          {/* Download Progress */}
          {(phase === 'downloading' || phase === 'applying' || phase === 'ready') && (
            <div className="space-y-1.5">
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${phase === 'applying' || phase === 'ready' ? 100 : Math.max(6, percent)}%` }}
                />
              </div>
              <p className="text-center text-[11px] font-semibold text-slate-500 tabular-nums">
                {phase === 'applying'
                  ? isUrdu
                    ? 'App reload ho rahi hai...'
                    : 'Switching bundle & reloading...'
                  : phase === 'ready'
                    ? isUrdu
                      ? 'Install & Restart par click karein'
                      : 'Ready! Tap Install & Restart'
                    : isUrdu
                      ? 'App minimize kar sakte hain — download background mein chalta rahega.'
                      : 'You can minimize the app — downloading continues in the background.'}
              </p>
            </div>
          )}

          {errorText && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {errorText}
            </p>
          )}

          {/* Actions */}
          {phase === 'downloading' ? (
            <button
              type="button"
              onClick={onMinimize}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 text-sm font-bold text-slate-800 hover:bg-slate-100"
            >
              <Minimize2 className="h-4 w-4" />
              {isUrdu ? 'Background Mein Download Karein' : 'Continue in Background'}
            </button>
          ) : phase === 'ready' ? (
            <button
              type="button"
              onClick={onApplyReady}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-sm font-bold text-white shadow-sm hover:bg-emerald-700"
            >
              <RefreshCw className="h-4 w-4" />
              {isUrdu ? 'Install & Restart' : 'Install & Restart'}
            </button>
          ) : phase === 'applying' ? null : (
            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="h-11 flex-1 rounded-2xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {isUrdu ? 'Later' : 'Later'}
              </button>
              <button
                type="button"
                onClick={handleUpdateClick}
                className="inline-flex h-11 flex-[1.5] items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 text-sm font-bold text-white shadow-sm hover:bg-emerald-700"
              >
                <RefreshCw className="h-4 w-4" />
                {phase === 'error'
                  ? 'Retry'
                  : sizeLabel
                    ? `Update (${sizeLabel})`
                    : 'Update Now'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
