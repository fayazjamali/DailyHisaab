import React from 'react';
import { CalendarCheck2, History, Home, Plus, Settings } from 'lucide-react';
import { useHisaab } from '../context/HisaabContext';

export const BottomNav: React.FC = () => {
  const { activeTab, setActiveTab, openNewEntryModal, selectedDate, getDaySnapshot, t } = useHisaab();
  const snap = getDaySnapshot(selectedDate);
  const needsCloseBadge = activeTab !== 'close' && !snap.isClosed && snap.entries.length > 0;

  return (
    <div className="fixed bottom-0 left-1/2 z-30 w-full max-w-[480px] -translate-x-1/2 px-3 pb-2.5 pointer-events-none safe-bottom">
      <nav
        className="pointer-events-auto grid grid-cols-5 items-center rounded-full p-1.5 surface-nav-pill ring-1 ring-slate-200/70"
        aria-label="Main navigation"
      >
        {/* Home */}
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className={`flex h-12 flex-col items-center justify-center gap-0.5 rounded-full transition-all ${
            activeTab === 'home'
              ? 'bg-emerald-50 text-emerald-700'
              : 'text-slate-400 hover:text-slate-700'
          }`}
          aria-current={activeTab === 'home' ? 'page' : undefined}
        >
          <Home className={`h-[19px] w-[19px] ${activeTab === 'home' ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
          <span className={`text-[9.5px] leading-none whitespace-nowrap ${activeTab === 'home' ? 'font-bold' : 'font-medium'}`}>
            {t.navHome}
          </span>
        </button>

        {/* History */}
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`flex h-12 flex-col items-center justify-center gap-0.5 rounded-full transition-all ${
            activeTab === 'history'
              ? 'bg-emerald-50 text-emerald-700'
              : 'text-slate-400 hover:text-slate-700'
          }`}
          aria-current={activeTab === 'history' ? 'page' : undefined}
        >
          <History className={`h-[19px] w-[19px] ${activeTab === 'history' ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
          <span className={`text-[9.5px] leading-none whitespace-nowrap ${activeTab === 'history' ? 'font-bold' : 'font-medium'}`}>
            {t.navHistory}
          </span>
        </button>

        {/* Centered + Action */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={() =>
              openNewEntryModal(
                'in',
                activeTab === 'home' || activeTab === 'close' ? selectedDate : undefined
              )
            }
            className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-600 text-white shadow-md shadow-emerald-600/30 transition-transform active:scale-90 hover:bg-emerald-700"
            aria-label={t.newEntry}
          >
            <Plus className="h-5 w-5 stroke-[2.7]" />
          </button>
        </div>

        {/* Close Day */}
        <button
          type="button"
          onClick={() => setActiveTab('close')}
          className={`flex h-12 flex-col items-center justify-center gap-0.5 rounded-full transition-all ${
            activeTab === 'close'
              ? 'bg-emerald-50 text-emerald-700'
              : 'text-slate-400 hover:text-slate-700'
          }`}
          aria-current={activeTab === 'close' ? 'page' : undefined}
        >
          <div className="relative">
            <CalendarCheck2 className={`h-[19px] w-[19px] ${activeTab === 'close' ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
            {needsCloseBadge && (
              <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-amber-500 ring-2 ring-white" />
            )}
          </div>
          <span className={`text-[9.5px] leading-none whitespace-nowrap ${activeTab === 'close' ? 'font-bold' : 'font-medium'}`}>
            {t.navClose}
          </span>
        </button>

        {/* Settings */}
        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`flex h-12 flex-col items-center justify-center gap-0.5 rounded-full transition-all ${
            activeTab === 'settings'
              ? 'bg-emerald-50 text-emerald-700'
              : 'text-slate-400 hover:text-slate-700'
          }`}
          aria-current={activeTab === 'settings' ? 'page' : undefined}
        >
          <Settings className={`h-[19px] w-[19px] ${activeTab === 'settings' ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
          <span className={`text-[9.5px] leading-none whitespace-nowrap ${activeTab === 'settings' ? 'font-bold' : 'font-medium'}`}>
            {t.navSettings}
          </span>
        </button>
      </nav>
    </div>
  );
};
