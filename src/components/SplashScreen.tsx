import React from 'react';

interface SplashScreenProps {
  visible: boolean;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ visible }) => {
  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-between bg-black text-white transition-opacity duration-300 ${
        visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
      aria-hidden={!visible}
    >
      <div className="h-12" />

      <div className="flex flex-col items-center gap-5 px-6 text-center">
        <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-[26px] bg-black shadow-2xl ring-1 ring-emerald-400/20">
          <img
            src="./icons/rozkhata-logo.png"
            alt="RozKhata logo"
            className="h-full w-full object-contain"
          />
        </div>

        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">RozKhata</h1>
          <p className="mt-1.5 text-sm font-medium text-emerald-300/80">
            Dakhal &amp; Account · Offline Ready
          </p>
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
