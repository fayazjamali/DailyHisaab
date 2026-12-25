import React from 'react';
import { CalendarCheck2, History, Home, Plus, Settings } from 'lucide-react';
import { NavTab } from '../types';
import { useHisaab } from '../context/HisaabContext';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'history', label: 'History', icon: History },
  { id: 'close', label: 'Close Day', icon: CalendarCheck2 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const BottomNav: React.FC = () => {
  const { activeTab, setActiveTab, openNewEntryModal, selectedDate, getDaySnapshot } = useHisaab();
  const snap = getDaySnapshot(selectedDate);
  const needsCloseBadge = activeTab !== 'close' && !snap.isClosed && snap.entries.length > 0;

  return (
    <div className="fixed bottom-0 left-1/2 z-30 w-full max-w-[480px] -translate-x-1/2 pointer-events-none">
      {/* Persistent bottom action button (+ Add Entry) */}
      <div className="flex justify-end px-4 pb-3">
        <button
          type="button"
          onClick={() => openNewEntryModal('out', activeTab === 'home' || activeTab === 'close' ? selectedDate : undefined)}
          className="pointer-events-auto inline-flex h-12 items-center gap-2 rounded-full bg-slate-900 px-5 text-sm font-semibold text-white shadow-fab transition-transform active:scale-95 hover:bg-slate-800"
          aria-label="Add Entry"
        >
          <Plus className="h-5 w-5 stroke-[2.5]" />
          <span>Add Entry</span>
        </button>
      </div>

      {/* 4-Tab Bottom Navigation Bar */}
      <nav
        className="pointer-events-auto border-t border-slate-200/90 bg-white/95 backdrop-blur-md safe-bottom"
        aria-label="Main navigation"
      >
        <div className="grid grid-cols-4 px-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`relative flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 transition-colors ${
                  active ? 'text-slate-900' : 'text-slate-400 hover:text-slate-600'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <div className="relative">
                  <Icon className={`h-[21px] w-[21px] ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                  {id === 'close' && needsCloseBadge && (
                    <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-amber-500 ring-2 ring-white" />
                  )}
                </div>
                <span className={`text-[11px] leading-none ${active ? 'font-semibold' : 'font-medium'}`}>
                  {label}
                </span>
                {active && (
                  <span className="absolute bottom-1 h-0.5 w-6 rounded-full bg-slate-900" />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
