import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, DownloadCloud, Info, Loader2, X } from 'lucide-react';
import { HisaabProvider, useHisaab } from './context/HisaabContext';
import { SplashScreen } from './components/SplashScreen';
import { BottomNav } from './components/BottomNav';
import { EntryModal } from './components/EntryModal';
import { OpeningAdjustModal } from './components/OpeningAdjustModal';
import { WhatsAppReportModal } from './components/WhatsAppReportModal';
import { ExportReceiptModal } from './components/ExportReceiptModal';
import { OtaDownloadPhase, UpdateModal } from './components/UpdateModal';
import { HomeView } from './views/HomeView';
import { HistoryView } from './views/HistoryView';
import { CloseDayView } from './views/CloseDayView';
import { SettingsView } from './views/SettingsView';
import {
  OtaUpdateInfo,
  UpdateService,
  describeUpdateError,
  formatDownloadSize,
  formatVersionTag,
} from './utils/updater';

const AppShell: React.FC = () => {
  const { ready, activeTab, toast, dismissToast, showToast, language } = useHisaab();
  const [minSplashDone, setMinSplashDone] = useState(false);

  // Subtle non-blocking update state: NEVER auto-pops a modal on first launch!
  const [availableUpdate, setAvailableUpdate] = useState<OtaUpdateInfo | null>(null);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  // Background download state
  const [dlPhase, setDlPhase] = useState<OtaDownloadPhase>('idle');
  const [dlPercent, setDlPercent] = useState(0);
  const [dlError, setDlError] = useState('');
  const [readyBundleId, setReadyBundleId] = useState<string | null>(null);
  const modalOpenRef = useRef(false);
  modalOpenRef.current = updateModalOpen;
  const abortCtrlRef = useRef<AbortController | null>(null);

  const isUrdu = language === 'ur_roman';

  useEffect(() => {
    const t = setTimeout(() => setMinSplashDone(true), 420);
    return () => clearTimeout(t);
  }, []);

  // Confirm active bundle healthy immediately on mount
  useEffect(() => {
    void UpdateService.notifyAppReady();
  }, []);

  // Silently check for updates when online
  useEffect(() => {
    let active = true;
    const runCheck = () => {
      if (dlPhase === 'downloading' || dlPhase === 'applying' || dlPhase === 'ready') return;
      void UpdateService.checkForUpdates().then((info) => {
        if (!active || !info) return;
        setAvailableUpdate(info);
      });
    };

    const initialTimer = setTimeout(runCheck, 1800);
    const onOnline = () => runCheck();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') runCheck();
    };
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      active = false;
      clearTimeout(initialTimer);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [dlPhase]);

  const handleManualUpdateCheck = async () => {
    if (checkingUpdate) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      showToast(
        isUrdu ? 'Update check karne ke liye internet on karein.' : 'Connect to internet to check for updates.',
        'info'
      );
      return;
    }
    setCheckingUpdate(true);
    try {
      const info = await UpdateService.checkForUpdates();
      if (info) {
        setAvailableUpdate(info);
        setUpdateModalOpen(true);
      } else {
        showToast(
          isUrdu ? 'App pehle se latest version par hai!' : 'You are on the latest version!',
          'info'
        );
      }
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleStartDownload = async () => {
    if (!availableUpdate || dlPhase === 'downloading') return;
    abortCtrlRef.current?.abort();
    const controller = new AbortController();
    abortCtrlRef.current = controller;

    setDlError('');
    setDlPercent(0);
    setDlPhase('downloading');
    try {
      const result = await UpdateService.downloadAndApply(
        availableUpdate,
        (p) => setDlPercent(p),
        { applyImmediately: false, signal: controller.signal }
      );
      setReadyBundleId(result.bundleId);

      if (modalOpenRef.current) {
        setDlPhase('applying');
        await UpdateService.applyDownloadedBundle(result.bundleId, result.version);
      } else {
        setDlPhase('ready');
        showToast(
          isUrdu
            ? `Update ${formatVersionTag(result.version)} download ho gaya — install karne ke liye tap karein.`
            : `Update ${formatVersionTag(result.version)} ready! Tap the update bar to restart.`,
          'success'
        );
      }
    } catch (err) {
      if (controller.signal.aborted) {
        setDlPhase('idle');
        setDlPercent(0);
        setDlError('');
      } else {
        setDlPhase('error');
        setDlError(describeUpdateError(err, isUrdu));
      }
    }
  };

  const handleCancelDownload = () => {
    abortCtrlRef.current?.abort();
    setDlPhase('idle');
    setDlPercent(0);
    setDlError('');
  };

  const handleApplyReady = async () => {
    if (!readyBundleId) return;
    setDlPhase('applying');
    try {
      await UpdateService.applyDownloadedBundle(readyBundleId, availableUpdate?.version);
    } catch (err) {
      setDlPhase('error');
      setDlError(describeUpdateError(err, isUrdu));
    }
  };

  const showSplash = !ready || !minSplashDone;
  const sizeLabel = availableUpdate ? formatDownloadSize(availableUpdate.sizeBytes) : '';

  return (
    <>
      <SplashScreen visible={showSplash} />

      <div className="mx-auto min-h-[100dvh] w-full max-w-[480px] bg-[#F5F6F8] sm:border-x sm:border-[#E6E8EE] sm:shadow-xl">
        {/* Subtle clickable Update Available notice */}
        {availableUpdate && !updateModalOpen && (
          <div className="sticky top-0 z-20 px-4 pt-2.5 safe-top">
            <button
              type="button"
              onClick={() => setUpdateModalOpen(true)}
              className={`flex w-full items-center justify-between gap-2 rounded-2xl px-3.5 py-2 text-left text-[11.5px] font-semibold transition-transform active:scale-[0.99] ${
                dlPhase === 'ready'
                  ? 'bg-[#141518] text-white'
                  : dlPhase === 'downloading'
                    ? 'bg-[#141518] text-white'
                    : dlPhase === 'error'
                      ? 'border border-rose-200 bg-rose-50 text-rose-800'
                      : 'border border-[#D5EB7A] bg-[#F4FDE0] text-[#141518]'
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                {dlPhase === 'downloading' ? (
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#CEF560]" />
                ) : (
                  <DownloadCloud
                    className={`h-3.5 w-3.5 shrink-0 ${
                      dlPhase === 'ready'
                        ? 'text-[#CEF560]'
                        : dlPhase === 'error'
                          ? 'text-rose-600'
                          : 'text-emerald-700'
                    }`}
                  />
                )}
                <span className="truncate">
                  {dlPhase === 'downloading'
                    ? `Downloading ${formatVersionTag(availableUpdate.version)} · ${dlPercent}%${sizeLabel ? ` (${sizeLabel})` : ''}`
                    : dlPhase === 'ready'
                      ? `Update ${formatVersionTag(availableUpdate.version)} ready · Tap to restart`
                      : dlPhase === 'error'
                        ? `Update failed · Tap to retry`
                        : `Update available · ${formatVersionTag(availableUpdate.version)}${sizeLabel ? ` (${sizeLabel})` : ''}`}
                </span>
              </span>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  dlPhase === 'downloading' || dlPhase === 'ready'
                    ? 'bg-[#CEF560] text-[#141518]'
                    : 'bg-[#141518] text-white'
                }`}
              >
                {dlPhase === 'downloading' ? 'View' : dlPhase === 'ready' ? 'Install' : 'Open'}
              </span>
            </button>
          </div>
        )}

        <main>
          {activeTab === 'home' && (
            <HomeView
              hasUpdate={Boolean(availableUpdate)}
              checkingUpdate={checkingUpdate}
              onUpdateIconClick={() => {
                if (availableUpdate) setUpdateModalOpen(true);
                else void handleManualUpdateCheck();
              }}
            />
          )}
          {activeTab === 'history' && <HistoryView />}
          {activeTab === 'close' && <CloseDayView />}
          {activeTab === 'settings' && (
            <SettingsView
              onManualUpdateCheck={handleManualUpdateCheck}
              checkingUpdate={checkingUpdate}
            />
          )}
        </main>

        <BottomNav />
        <EntryModal />
        <OpeningAdjustModal />
        <WhatsAppReportModal />
        <ExportReceiptModal />

        {updateModalOpen && availableUpdate && (
          <UpdateModal
            update={availableUpdate}
            phase={dlPhase}
            percent={dlPercent}
            errorText={dlError}
            onStartDownload={handleStartDownload}
            onCancelDownload={handleCancelDownload}
            onApplyReady={handleApplyReady}
            onMinimize={() => setUpdateModalOpen(false)}
            onClose={() => {
              if (dlPhase !== 'downloading') setUpdateModalOpen(false);
            }}
          />
        )}

        {/* Clean Snackbar Toast above floating pill bottom nav */}
        {toast && (
          <div className="pointer-events-none fixed bottom-[88px] left-1/2 z-30 w-[calc(100%-32px)] max-w-[440px] -translate-x-1/2">
            <div
              className={`pointer-events-auto flex items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-xs font-semibold text-white shadow-lg animate-pop-in ${
                toast.tone === 'danger'
                  ? 'bg-rose-600'
                  : toast.tone === 'info'
                    ? 'bg-neutral-800'
                    : 'bg-[#141518]'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                {toast.tone === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#CEF560]" />
                ) : (
                  <Info className="h-4 w-4 shrink-0 text-neutral-300" />
                )}
                {toast.text}
              </span>
              <button
                type="button"
                onClick={dismissToast}
                className="rounded-full p-0.5 text-white/70 hover:text-white"
                aria-label="Dismiss"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export function App() {
  return (
    <HisaabProvider>
      <AppShell />
    </HisaabProvider>
  );
}

export default App;
