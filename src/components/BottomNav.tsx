import React from 'react';
import { CalendarCheck2, History, Home, Plus, Settings } from 'lucide-react';
import { useHisaab } from '../context/HisaabContext';

export const BottomNav: React.FC = () => {
  const { activeTab, setActiveTab, openNewEntryModal, selectedDate, getDaySnapshot, t } = useHisaab();
  const snap = getDaySnapshot(selectedDate);
  const needsCloseBadge = activeTab !== 'close' && !snap.isClosed && snap.entries.length > 0;

  return (
    <nav
      className="fixed bottom-0 left-1/2 z-30 w-full max-w-[480px] -translate-x-1/2 border-t border-slate-200/80 surface-glass safe-bottom"
      aria-label="Main navigation"
    >
      <div className="grid grid-cols-5 items-end px-1 pt-1 pb-1">
        {/* Home */}
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className={`relative flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 transition-colors ${
            activeTab === 'home' ? 'text-slate-900' : 'text-slate-400 hover:text-slate-600'
          }`}
          aria-current={activeTab === 'home' ? 'page' : undefined}
        >
          <Home className={`h-[20px] w-[20px] ${activeTab === 'home' ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
          <span className={`text-[10.5px] leading-none whitespace-nowrap ${activeTab === 'home' ? 'font-bold' : 'font-medium'}`}>
            {t.navHome}
          </span>
        </button>

        {/* History */}
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`relative flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 transition-colors ${
            activeTab === 'history' ? 'text-slate-900' : 'text-slate-400 hover:text-slate-600'
          }`}
          aria-current={activeTab === 'history' ? 'page' : undefined}
        >
          <History className={`h-[20px] w-[20px] ${activeTab === 'history' ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
          <span className={`text-[10.5px] leading-none whitespace-nowrap ${activeTab === 'history' ? 'font-bold' : 'font-medium'}`}>
            {t.navHistory}
          </span>
        </button>

        {/* Centered Docked + Button (never overlaps cards!) */}
        <div className="flex flex-col items-center justify-center pb-1">
          <button
            type="button"
            onClick={() =>
              openNewEntryModal(
                'in',
                activeTab === 'home' || activeTab === 'close' ? selectedDate : undefined
              )
            }
            className="-mt-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-fab ring-4 ring-white/90 transition-transform active:scale-90 hover:bg-slate-800"
            aria-label={t.newEntry}
          >
            <Plus className="h-6 w-6 stroke-[2.6]" />
          </button>
          <span className="mt-1 text-[10px] font-bold leading-none text-slate-700 whitespace-nowrap">
            {t.addEntry}
          </span>
        </div>

        {/* Close Day */}
        <button
          type="button"
          onClick={() => setActiveTab('close')}
          className={`relative flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 transition-colors ${
            activeTab === 'close' ? 'text-slate-900' : 'text-slate-400 hover:text-slate-600'
          }`}
          aria-current={activeTab === 'close' ? 'page' : undefined}
        >
          <div className="relative">
            <CalendarCheck2 className={`h-[20px] w-[20px] ${activeTab === 'close' ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
            {needsCloseBadge && (
              <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-amber-500 ring-2 ring-white" />
            )}
          </div>
          <span className={`text-[10.5px] leading-none whitespace-nowrap ${activeTab === 'close' ? 'font-bold' : 'font-medium'}`}>
            {t.navClose}
          </span>
        </button>

        {/* Settings */}
        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`relative flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 transition-colors ${
            activeTab === 'settings' ? 'text-slate-900' : 'text-slate-400 hover:text-slate-600'
          }`}
          aria-current={activeTab === 'settings' ? 'page' : undefined}
        >
          <Settings className={`h-[20px] w-[20px] ${activeTab === 'settings' ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
          <span className={`text-[10.5px] leading-none whitespace-nowrap ${activeTab === 'settings' ? 'font-bold' : 'font-medium'}`}>
            {t.navSettings}
          </span>
        </button>
      </div>
    </nav>
  );
};
