import React, { useState } from 'react';
import { CheckCircle2, DownloadCloud, Loader2, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { useHisaab } from '../context/HisaabContext';
import {
  OtaUpdateInfo,
  UpdateService,
  formatVersionTag,
  isNativeUpdaterAvailable,
} from '../utils/updater';

interface UpdateModalProps {
  update: OtaUpdateInfo;
  onDismiss: () => void;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({ update, onDismiss }) => {
  const { language, showToast } = useHisaab();
  const [status, setStatus] = useState<'idle' | 'downloading' | 'applying' | 'error'>('idle');
  const [percent, setPercent] = useState(0);
  const [errorText, setErrorText] = useState('');

  const isUrdu = language === 'ur_roman';
  const versionTag = formatVersionTag(update.version);

  const handleUpdateNow = async () => {
    if (!isNativeUpdaterAvailable()) {
      showToast(
        isUrdu
          ? 'Web preview: latest version GitHub par tayar hai (APK mein auto update hota hai).'
          : 'Web preview: live OTA downloads apply inside the installed Android APK.',
        'info'
      );
      if (update.releaseUrl) {
        window.open(update.releaseUrl, '_blank', 'noopener,noreferrer');
      }
      return;
    }

    setErrorText('');
    setStatus('downloading');
    setPercent(0);
    try {
      await UpdateService.downloadAndApply(update, (p) => {
        setPercent(p);
        if (p >= 100) setStatus('applying');
      });
      setStatus('applying');
    } catch {
      setStatus('error');
      setErrorText(
        isUrdu
          ? 'Update download nahi hua. Internet check kar ke dobara koshish karein.'
          : 'Download failed. Please check your internet connection and try again.'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ota-update-title"
      onClick={() => {
        if (status === 'idle' || status === 'error') onDismiss();
      }}
    >
      <div
        className="w-full max-w-[400px] overflow-hidden rounded-[26px] bg-white shadow-2xl animate-pop-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 bg-slate-900 px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400">
              {status === 'downloading' || status === 'applying' ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <DownloadCloud className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2 id="ota-update-title" className="text-[16px] font-bold leading-tight">
                {isUrdu ? `Update Available (${versionTag})` : `Update Available (${versionTag})`}
              </h2>
              <p className="mt-0.5 text-[11px] font-medium text-slate-300">
                {status === 'downloading'
                  ? isUrdu
                    ? `Download ho raha hai... ${percent}%`
                    : `Downloading update... ${percent}%`
                  : status === 'applying'
                    ? isUrdu
                      ? 'Update lag raha hai...'
                      : 'Applying update & reloading...'
                    : isUrdu
                      ? 'Naya DailyHisaab version tayar hai'
                      : 'A newer DailyHisaab web update is ready'}
              </p>
            </div>
          </div>
          {(status === 'idle' || status === 'error') && (
            <button
              type="button"
              onClick={onDismiss}
              className="rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="space-y-3.5 px-5 py-4">
          {/* Bulleted Release Notes */}
          {update.notes.length > 0 && (
            <div className="rounded-2xl bg-slate-50 p-3.5 ring-1 ring-slate-200/70">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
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

          {/* Safe Data Reassurance */}
          <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-[11.5px] font-medium text-emerald-800">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>
              {isUrdu
                ? 'Aap ke saare ledger entries aur backups bilkul mehfooz rahenge.'
                : 'All your local ledger entries stay completely safe & untouched.'}
            </span>
          </div>

          {/* Download Progress */}
          {(status === 'downloading' || status === 'applying') && (
            <div className="space-y-1">
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-200"
                  style={{ width: `${status === 'applying' ? 100 : Math.max(8, percent)}%` }}
                />
              </div>
              <p className="text-center text-[11px] font-semibold text-slate-500 tabular-nums">
                {status === 'applying'
                  ? isUrdu
                    ? 'App reload ho rahi hai...'
                    : 'Switching bundle & reloading...'
                  : `${percent}%`}
              </p>
            </div>
          )}

          {errorText && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {errorText}
            </p>
          )}

          {/* Buttons */}
          {(status === 'idle' || status === 'error') && (
            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={onDismiss}
                className="h-11 flex-1 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {isUrdu ? 'Later' : 'Later'}
              </button>
              <button
                type="button"
                onClick={handleUpdateNow}
                className="inline-flex h-11 flex-[1.5] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-sm font-bold text-white shadow-sm hover:bg-emerald-700"
              >
                <RefreshCw className="h-4 w-4" />
                {status === 'error'
                  ? isUrdu
                    ? 'Retry'
                    : 'Retry'
                  : isUrdu
                    ? 'Update Now'
                    : 'Update Now'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
