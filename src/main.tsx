import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './index.css';
import { notifyAppReadyAndSyncVersion } from './utils/updater';

// Immediately tell @capgo/capacitor-updater the loaded bundle is healthy
// so it does not trigger an automatic rollback, and sync active version.
void notifyAppReadyAndSyncVersion();

// Inside Capacitor native APK, NEVER run a Workbox Service Worker:
// SW caches on https://localhost/ can intercept OTA bundles and keep serving stale code.
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (Capacitor.isNativePlatform()) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => Promise.all(regs.map((r) => r.unregister())))
      .catch(() => undefined);
    if ('caches' in window) {
      caches
        .keys()
        .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .catch(() => undefined);
    }
  } else if (
    (window.location.protocol === 'https:' ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1') &&
    !window.location.pathname.endsWith('.html')
  ) {
    registerSW({ immediate: true });
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
