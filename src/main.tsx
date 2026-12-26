import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './index.css';
import { notifyAppReadyAndSyncVersion } from './utils/updater';

// Immediately tell @capgo/capacitor-updater the loaded bundle is healthy
// so it does not trigger an automatic rollback, and sync active version.
void notifyAppReadyAndSyncVersion();

// Register offline-first service worker only on real http(s) origins (skip in standalone preview file)
if (
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  (window.location.protocol === 'https:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1') &&
  !window.location.pathname.endsWith('.html')
) {
  registerSW({ immediate: true });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
