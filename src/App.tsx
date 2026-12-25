import React, { useEffect, useState } from 'react';
import { CheckCircle2, Info, X } from 'lucide-react';
import { HisaabProvider, useHisaab } from './context/HisaabContext';
import { SplashScreen } from './components/SplashScreen';
import { BottomNav } from './components/BottomNav';
import { EntryModal } from './components/EntryModal';
import { OpeningAdjustModal } from './components/OpeningAdjustModal';
import { HomeView } from './views/HomeView';
import { HistoryView } from './views/HistoryView';
import { CloseDayView } from './views/CloseDayView';
import { SettingsView } from './views/SettingsView';

const AppShell: React.FC = () => {
  const { ready, activeTab, toast, dismissToast } = useHisaab();
  const [minSplashDone, setMinSplashDone] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setMinSplashDone(true), 650);
    return () => clearTimeout(t);
  }, []);

  const showSplash = !ready || !minSplashDone;

  return (
    <>
      <SplashScreen visible={showSplash} />

      <div className="mx-auto min-h-[100dvh] w-full max-w-[480px] bg-canvas shadow-none sm:my-0 sm:min-h-[100dvh] sm:border-x sm:border-slate-200/80 sm:shadow-xl">
        <main>
          {activeTab === 'home' && <HomeView />}
          {activeTab === 'history' && <HistoryView />}
          {activeTab === 'close' && <CloseDayView />}
          {activeTab === 'settings' && <SettingsView />}
        </main>

        <BottomNav />
        <EntryModal />
        <OpeningAdjustModal />

        {/* Toast feedback (bottom snackbar style above nav) */}
        {toast && (
          <div className="fixed bottom-[126px] left-1/2 z-50 w-[calc(100%-32px)] max-w-[440px] -translate-x-1/2 animate-pop-in pointer-events-none">
            <div
              className={`pointer-events-auto flex items-center justify-between gap-2 rounded-2xl px-4 py-3 text-xs font-semibold text-white shadow-lg ${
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
                aria-label="Dismiss notification"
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
