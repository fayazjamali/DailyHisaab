import React, { useEffect, useState } from 'react';
import { CheckCircle2, Info, X } from 'lucide-react';
import { HisaabProvider, useHisaab } from './context/HisaabContext';
import { SplashScreen } from './components/SplashScreen';
import { BottomNav } from './components/BottomNav';
import { EntryModal } from './components/EntryModal';
import { OpeningAdjustModal } from './components/OpeningAdjustModal';
import { WhatsAppReportModal } from './components/WhatsAppReportModal';
import { ExportReceiptModal } from './components/ExportReceiptModal';
import { UpdateModal } from './components/UpdateModal';
import { HomeView } from './views/HomeView';
import { HistoryView } from './views/HistoryView';
import { CloseDayView } from './views/CloseDayView';
import { SettingsView } from './views/SettingsView';
import { OtaUpdateInfo, UpdateService } from './utils/updater';

const AppShell: React.FC = () => {
  const { ready, activeTab, toast, dismissToast, showToast, language } = useHisaab();
  const [minSplashDone, setMinSplashDone] = useState(false);
  const [availableUpdate, setAvailableUpdate] = useState<OtaUpdateInfo | null>(null);
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setMinSplashDone(true), 550);
    return () => clearTimeout(t);
  }, []);

  // Confirm active bundle healthy immediately on mount so @capgo/capacitor-updater never rolls back
  useEffect(() => {
    void UpdateService.notifyAppReady();
  }, []);

  // Silently check raw version.json from GitHub on launch, reconnect, and foreground resume
  useEffect(() => {
    let active = true;
    const runCheck = () => {
      void UpdateService.checkForUpdates().then((info) => {
        if (!active || !info) return;
        setAvailableUpdate(info);
      });
    };

    const initialTimer = setTimeout(runCheck, 1500);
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
  }, []);

  const handleManualUpdateCheck = async () => {
    if (checkingUpdate) return;
    setCheckingUpdate(true);
    try {
      const info = await UpdateService.checkForUpdates();
      if (info) {
        setDismissedVersion(null);
        setAvailableUpdate(info);
      } else {
        showToast(
          language === 'ur_roman'
            ? 'App pehle se latest version par hai!'
            : 'You are on the latest version!',
          'info'
        );
      }
    } finally {
      setCheckingUpdate(false);
    }
  };

  const showSplash = !ready || !minSplashDone;
  const showUpdateModal =
    Boolean(availableUpdate) && availableUpdate?.version !== dismissedVersion;

  return (
    <>
      <SplashScreen visible={showSplash} />

      <div className="mx-auto min-h-[100dvh] w-full max-w-[480px] bg-canvas sm:border-x sm:border-slate-200/80 sm:shadow-xl">
        <main>
          {activeTab === 'home' && <HomeView />}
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

        {showUpdateModal && availableUpdate && (
          <UpdateModal
            update={availableUpdate}
            onDismiss={() => setDismissedVersion(availableUpdate.version)}
          />
        )}

        {/* Clean Snackbar Toast above docked bottom bar */}
        {toast && (
          <div className="fixed bottom-[82px] left-1/2 z-30 w-[calc(100%-32px)] max-w-[440px] -translate-x-1/2 animate-pop-in pointer-events-none">
            <div
              className={`pointer-events-auto flex items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-xs font-semibold text-white shadow-lg ${
                toast.tone === 'danger'
                  ? 'bg-red-600'
                  : toast.tone === 'info'
                    ? 'bg-slate-800'
                    : 'bg-slate-900'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                {toast.tone === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Info className="h-4 w-4 text-slate-300" />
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
