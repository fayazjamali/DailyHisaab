import React from 'react';

interface SplashScreenProps {
  visible: boolean;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ visible }) => {
  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-between bg-slate-900 text-white transition-opacity duration-300 ${
        visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
      aria-hidden={!visible}
    >
      <div className="h-12" />

      <div className="flex flex-col items-center gap-5 px-6 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-[24px] bg-slate-800 shadow-2xl ring-1 ring-white/10">
          <svg viewBox="0 0 64 64" className="h-14 w-14" aria-hidden="true">
            <rect x="10" y="13" width="44" height="17" rx="5" fill="#10B981" />
            <rect x="10" y="34" width="44" height="17" rx="5" fill="#3B82F6" />
            <rect x="23" y="19.5" width="18" height="4" rx="2" fill="#FFFFFF" fillOpacity="0.95" />
            <circle cx="19" cy="42.5" r="2.6" fill="#FFFFFF" fillOpacity="0.95" />
            <rect x="25" y="40.5" width="21" height="4" rx="2" fill="#FFFFFF" fillOpacity="0.95" />
          </svg>
        </div>

        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">DailyHisaab</h1>
          <p className="mt-1.5 text-sm font-medium text-slate-400">Dakhal &amp; Account · Offline Ready</p>
        </div>
      </div>

      <div className="pb-10 text-center safe-bottom">
        <p className="text-xs font-medium tracking-wide text-slate-400">
          Powered By <span className="font-semibold text-slate-200">Fayaz Jamali</span>
        </p>
      </div>
    </div>
  );
};
