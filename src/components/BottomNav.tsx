import React, { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CalendarCheck2,
  History,
  Home,
  Plus,
  Settings,
} from 'lucide-react';
import { EntryType } from '../types';
import { useHisaab } from '../context/HisaabContext';

export const BottomNav: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    openNewEntryModal,
    selectedDate,
    getDaySnapshot,
    entryModalOpen,
    language,
    t,
  } = useHisaab();

  const [dialOpen, setDialOpen] = useState(false);
  const snap = getDaySnapshot(selectedDate);
  const needsCloseBadge = activeTab !== 'close' && !snap.isClosed && snap.entries.length > 0;
  const isUrdu = language === 'ur_roman';

  useEffect(() => {
    if (entryModalOpen) setDialOpen(false);
  }, [entryModalOpen]);

  const handlePickAction = (entryType: EntryType) => {
    setDialOpen(false);
    openNewEntryModal(
      entryType,
      activeTab === 'home' || activeTab === 'close' ? selectedDate : undefined
    );
  };

  const dialActions: Array<{
    type: EntryType;
    label: string;
    icon: React.FC<{ className?: string }>;
    circleCls: string;
    posCls: string;
    delayMs: number;
  }> = [
    {
      type: 'in',
      label: isUrdu ? 'Paisa Aaya' : 'Money In',
      icon: ArrowDownLeft,
      circleCls: 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30',
      posCls: '-translate-x-[96px] -translate-y-[66px]',
      delayMs: 0,
    },
    {
      type: 'out',
      label: isUrdu ? 'Paisa Gaya' : 'Money Go',
      icon: ArrowUpRight,
      circleCls: 'bg-rose-600 text-white shadow-lg shadow-rose-600/30',
      posCls: 'translate-x-0 -translate-y-[108px]',
      delayMs: 45,
    },
    {
      type: 'transfer',
      label: t.transfer,
      icon: ArrowLeftRight,
      circleCls: 'bg-[#141518] text-[#CEF560] shadow-lg shadow-black/25',
      posCls: 'translate-x-[96px] -translate-y-[66px]',
      delayMs: 90,
    },
  ];

  return (
    <>
      {/* Backdrop scrim when speed dial is open */}
      {dialOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#141518]/30 backdrop-blur-[2px] animate-fade-in"
          onClick={() => setDialOpen(false)}
          aria-hidden="true"
        />
      )}

      <div className="pointer-events-none fixed bottom-0 left-1/2 z-40 w-full max-w-[480px] -translate-x-1/2 px-3 pb-2.5 safe-bottom">
        {/* Animated 3-button Speed Dial radiating symmetrically from center + */}
        {dialOpen && (
          <div className="relative h-0 w-full">
            {dialActions.map((act) => {
              const Icon = act.icon;
              return (
                <div
                  key={act.type}
                  className={`pointer-events-auto absolute bottom-0 left-0 right-0 flex justify-center ${act.posCls}`}
                >
                  <button
                    type="button"
                    onClick={() => handlePickAction(act.type)}
                    style={{ animationDelay: `${act.delayMs}ms` }}
                    className="group flex flex-col items-center gap-1.5 animate-dial-pop focus:outline-none"
                  >
                    <span
                      className={`flex h-12 w-12 items-center justify-center rounded-full ring-4 ring-white transition-transform duration-150 group-active:scale-90 ${act.circleCls}`}
                    >
                      <Icon className="h-5 w-5 stroke-[2.5]" />
                    </span>
                    <span className="whitespace-nowrap rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#141518] shadow-md ring-1 ring-[#EAECEF]">
                      {act.label}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <nav
          className="pointer-events-auto grid grid-cols-5 items-center rounded-full p-1.5 surface-nav-pill"
          aria-label="Main navigation"
        >
          {/* Home */}
          <button
            type="button"
            onClick={() => {
              setDialOpen(false);
              setActiveTab('home');
            }}
            className={`flex h-11 flex-col items-center justify-center gap-0.5 rounded-full transition-colors ${
              activeTab === 'home'
                ? 'bg-[#F0FAD2] text-[#141518]'
                : 'text-neutral-400 hover:text-[#141518]'
            }`}
            aria-current={activeTab === 'home' ? 'page' : undefined}
          >
            <Home className={`h-[18px] w-[18px] ${activeTab === 'home' ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
            <span className={`text-[9.5px] leading-none whitespace-nowrap ${activeTab === 'home' ? 'font-bold' : 'font-medium'}`}>
              {t.navHome}
            </span>
          </button>

          {/* History */}
          <button
            type="button"
            onClick={() => {
              setDialOpen(false);
              setActiveTab('history');
            }}
            className={`flex h-11 flex-col items-center justify-center gap-0.5 rounded-full transition-colors ${
              activeTab === 'history'
                ? 'bg-[#F0FAD2] text-[#141518]'
                : 'text-neutral-400 hover:text-[#141518]'
            }`}
            aria-current={activeTab === 'history' ? 'page' : undefined}
          >
            <History className={`h-[18px] w-[18px] ${activeTab === 'history' ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
            <span className={`text-[9.5px] leading-none whitespace-nowrap ${activeTab === 'history' ? 'font-bold' : 'font-medium'}`}>
              {t.navHistory}
            </span>
          </button>

          {/* Centered + Speed Dial Trigger */}
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => setDialOpen((prev) => !prev)}
              className={`flex h-11 w-11 items-center justify-center rounded-full shadow-fab transition-all duration-200 active:scale-90 ${
                dialOpen
                  ? 'bg-[#CEF560] text-[#141518] ring-2 ring-[#141518]'
                  : 'bg-[#141518] text-[#CEF560] hover:bg-neutral-800'
              }`}
              aria-label={dialOpen ? t.close : t.newEntry}
              aria-expanded={dialOpen}
            >
              <Plus
                className={`h-5 w-5 stroke-[2.7] transition-transform duration-200 ${
                  dialOpen ? 'rotate-45' : 'rotate-0'
                }`}
              />
            </button>
          </div>

          {/* Close Day */}
          <button
            type="button"
            onClick={() => {
              setDialOpen(false);
              setActiveTab('close');
            }}
            className={`flex h-11 flex-col items-center justify-center gap-0.5 rounded-full transition-colors ${
              activeTab === 'close'
                ? 'bg-[#F0FAD2] text-[#141518]'
                : 'text-neutral-400 hover:text-[#141518]'
            }`}
            aria-current={activeTab === 'close' ? 'page' : undefined}
          >
            <div className="relative">
              <CalendarCheck2 className={`h-[18px] w-[18px] ${activeTab === 'close' ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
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
            onClick={() => {
              setDialOpen(false);
              setActiveTab('settings');
            }}
            className={`flex h-11 flex-col items-center justify-center gap-0.5 rounded-full transition-colors ${
              activeTab === 'settings'
                ? 'bg-[#F0FAD2] text-[#141518]'
                : 'text-neutral-400 hover:text-[#141518]'
            }`}
            aria-current={activeTab === 'settings' ? 'page' : undefined}
          >
            <Settings className={`h-[18px] w-[18px] ${activeTab === 'settings' ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
            <span className={`text-[9.5px] leading-none whitespace-nowrap ${activeTab === 'settings' ? 'font-bold' : 'font-medium'}`}>
              {t.navSettings}
            </span>
          </button>
        </nav>
      </div>
    </>
  );
};
