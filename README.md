# DailyHisaab

An offline-first mobile web app (PWA) ready to package as an Android APK, built strictly for tracking daily balances across two money locations:

- **Dakhal** — physical cash drawer
- **Account** — JazzCash / digital wallet

*Powered By Fayaz Jamali*

## Highlights

- **100% Offline-First:** All data lives locally in IndexedDB (with `localStorage` fallback). Zero backend, zero login wall, zero internet required.
- **Today's Live Snapshot (Home):** Dakhal Amount, Account Amount, Combined Amount, Total Went Out Today, Dakhal Got Today, and Account Got Today.
- **Label Highlight Bar:** Pre-seeded with `Expense`, `Liabilities`, `Suppliers`, and `Commetie`. Tap any label to highlight total spending and filter the transaction list. Create custom labels inline anytime.
- **Fast Entry Sheet:** Three tabs (`Money In`, `Money Out`, `Transfer`) with auto-filled editable local date & time, PKR formatting, and audited edits.
- **Morning Opening & End-of-Day Closing:** Automatically carries forward yesterday's verified closing balances, supports audited opening adjustments, computes `Expected vs Actual` with `Over / Short / Matched` badges, and locks closed days.
- **History & Records:** Quick presets (`Today`, `Yesterday`, `This Week`, `This Month`, `This Year`, `All Time`), exact date picker, custom date range, wallet filter, multi-label filter, mismatch count, drill-down summaries, and filtered CSV export.
- **Offline Backup & Restore:** Full `.json` database export/import with preview, `.csv` export, and confirmation-protected reset.

## Local Development

```bash
npm install
npm run dev
```

Build the production offline PWA bundle:

```bash
npm run build
npm run preview
```

## Packaging as an Android APK

### Option 1: GitHub Actions (No Android Studio needed)
Open the **Actions** tab on GitHub, select **Build Android APK**, and click **Run workflow**. Download the compiled `app-debug.apk` from the workflow artifacts.

### Option 2: Capacitor CLI (Local Android Studio)
```bash
npm install
npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
npx cap open android
```

### Option 3: PWABuilder
Deploy `dist/` to any HTTPS host (e.g., GitHub Pages, Netlify, or Vercel), paste the URL into [PWABuilder](https://www.pwabuilder.com/), and download the signed Android APK/AAB package. The app includes `manifest.json`, high-res icons, maskable icon, and a Workbox offline service worker.

---
DailyHisaab — Powered By Fayaz Jamali
