import React from 'react';

interface SplashScreenProps {
  visible: boolean;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ visible }) => {
  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-between bg-[#F5F6F8] text-[#141518] transition-opacity duration-300 ${
        visible ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
      }`}
      aria-hidden={!visible}
    >
      <div className="h-12" />

      <div className="flex flex-col items-center gap-4 px-6 text-center">
        <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-[22px] bg-[#141518] p-1 shadow-lg">
          <img
            src="./icons/rozkhata-logo.png"
            alt="RozKhata logo"
            className="h-full w-full object-contain"
          />
        </div>

        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#141518]">RozKhata</h1>
          <p className="mt-1 text-xs font-semibold text-neutral-500">
            Dakhal &amp; Account · Offline Cashbook
          </p>
        </div>
      </div>

      <div className="pb-10 text-center safe-bottom">
        <p className="text-xs font-medium tracking-wide text-neutral-400">
          Powered By <span className="font-bold text-[#141518]">Fayaz Jamali</span>
        </p>
      </div>
    </div>
  );
};
