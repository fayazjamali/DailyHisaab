import React, { useState } from 'react';
import { DownloadCloud, Loader2, RefreshCw, X } from 'lucide-react';
import { useHisaab } from '../context/HisaabContext';
import {
  OtaUpdateInfo,
  downloadAndApplyOtaUpdate,
  isNativeUpdaterAvailable,
} from '../utils/updater';

interface UpdateBannerProps {
  update: OtaUpdateInfo;
  onDismiss: () => void;
}

export const UpdateBanner: React.FC<UpdateBannerProps> = ({ update, onDismiss }) => {
  const { language, showToast } = useHisaab();
  const [status, setStatus] = useState<'idle' | 'downloading' | 'applying' | 'error'>('idle');
  const [percent, setPercent] = useState(0);
  const [errorText, setErrorText] = useState('');

  const isUrdu = language === 'ur_roman';

  const handleUpdateNow = async () => {
    if (!isNativeUpdaterAvailable()) {
      showToast(
        isUrdu
          ? 'Browser preview: page refresh karein (APK mein auto update hota hai).'
          : 'Web preview: refresh browser (installed APK updates automatically).',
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
      await downloadAndApplyOtaUpdate(update, (p) => {
        setPercent(p);
        if (p >= 100) setStatus('applying');
      });
      setStatus('applying');
    } catch {
      setStatus('error');
      setErrorText(
        isUrdu
          ? 'Update download nahi hua. Internet check kar ke dobara koshish karein.'
          : 'Could not download update. Check internet and try again.'
      );
    }
  };

  return (
    <div
      className="fixed left-1/2 top-3 z-50 w-[calc(100%-24px)] max-w-[456px] -translate-x-1/2 animate-pop-in"
      role="alert"
      aria-live="polite"
    >
      <div className="rounded-2xl border border-emerald-400/30 bg-slate-900 p-3.5 text-white shadow-2xl">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400">
              {status === 'downloading' || status === 'applying' ? (
                <Loader2 className="h-[18px] w-[18px] animate-spin" />
              ) : (
                <DownloadCloud className="h-[18px] w-[18px]" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold leading-tight text-white">
                {status === 'downloading'
                  ? isUrdu
                    ? `Update download ho raha hai (${percent}%)`
                    : `Downloading update (${percent}%)`
                  : status === 'applying'
                    ? isUrdu
                      ? 'Update lag raha hai...'
                      : 'Applying update...'
                    : isUrdu
                      ? 'Update available'
                      : 'Update available'}
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-slate-300">
                {update.version} ·{' '}
                {isUrdu
                  ? 'Aap ka data bilkul mehfooz rahega'
                  : 'Your local data stays completely safe'}
              </p>
            </div>
          </div>

          {status === 'idle' || status === 'error' ? (
            <button
              type="button"
              onClick={onDismiss}
              className="rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              aria-label="Dismiss update"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        {(status === 'downloading' || status === 'applying') && (
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all duration-200"
              style={{ width: `${status === 'applying' ? 100 : Math.max(8, percent)}%` }}
            />
          </div>
        )}

        {errorText && (
          <p className="mt-2 rounded-lg bg-red-500/20 px-2.5 py-1.5 text-[11px] font-medium text-red-200">
            {errorText}
          </p>
        )}

        {(status === 'idle' || status === 'error') && (
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={onDismiss}
              className="h-9 flex-1 rounded-xl bg-white/10 text-xs font-semibold text-slate-200 hover:bg-white/15"
            >
              {isUrdu ? 'Baad mein' : 'Later'}
            </button>
            <button
              type="button"
              onClick={handleUpdateNow}
              className="inline-flex h-9 flex-[1.6] items-center justify-center gap-1.5 rounded-xl bg-emerald-500 text-xs font-bold text-slate-950 hover:bg-emerald-400"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {status === 'error'
                ? isUrdu
                  ? 'Dobara Try'
                  : 'Retry'
                : isUrdu
                  ? 'Update now'
                  : 'Update now'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
