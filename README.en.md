# OffDay · БезСети

[Open the app](https://monktelegramov.github.io/offday/) · [Release v0.1.0](https://github.com/monktelegramov/offday/releases/tag/v0.1.0) · [Русский](README.md) · [CI](https://github.com/monktelegramov/offday/actions)

**Android** · [Download the signed v0.1.0 APK](https://github.com/monktelegramov/offday/releases/download/v0.1.0/OffDay-v0.1.0.apk) · [Install and transfer data](android/README.md)

The standalone APK includes all resources and works offline from first launch. It requires Android 9+ and a recent Android System WebView. The APK requests no INTERNET permission. Its vault is separate from the PWA.

A free Russian-language organizer for days without mobile data. Keep tickets, addresses, contact notes, static codes and checklists together. Check the actual local files before leaving home. No sign-up, cloud OCR, analytics or API key is required.

![Desktop overview](docs/desktop.png)

## First use on the web

1. Open the site online. Try the fictional demo ticket, favorites, search and checklists. Demo edits last until reload. To install, use your browser's install menu or Safari's Share → Add to Home Screen. Launch the installed copy online first. Its storage may be separate from the browser's.
2. Select **Добавить** (Add) and choose a unique long passphrase. Keep it safe. There is no password recovery service. Click **Мой день** to create another set.
3. Add a PDF, PNG, JPEG, WebP or TXT, or type the information. Use **Текст RU** or **QR и штрихкод** on a selected page. Correct the result, date, time and expiration manually. The source document stays unchanged. Use only permitted static codes. Never import credentials, authentication tokens, banking codes or secrets. Pattern checks cannot reliably identify them all.
4. Choose **Проверить** (Check) and wait for **Ресурсы приложения доступны**. The percentage counts today's local cards. The app cache has a separate check. For all dates, open **Материалы** and use the … menu. The check compares cache entries against the build inventory, decrypts the saved data and opens attachments, checking the first page of PDFs. A saved item may still need review or have an unknown expiry. Links require a connection. Issuers may reject saved codes or require online verification.
5. Turn on airplane mode, disable Wi-Fi, fully close and reopen the app, unlock and inspect the pages you need. Keep original tickets and independent copies available.

## Portability and privacy

Use **… → Экспорт в архив** to select cards and optionally checklists from one set. Protect the .offday file with its own passphrase. On another device, create a local vault, dismiss the editor, then use **… → Восстановить из архива**. Import creates a new set. Verify the contents before deleting anything. Print only explicitly selected entries. Dates, times and titles are printed. Address text is opt-in. Review titles for sensitive details.

An unlocked tab locks after five minutes of inactivity. Settings include theme, large text, manual locking and deletion. Browser storage and caches may be evicted. Site, browser and profile changes can isolate your vault. Keep backups. Downloaded originals and printouts are outside the vault. [Security model and reporting](SECURITY.md).

Limits include 12 MB per file, 100 pages per PDF and 48 MiB of serialized vault data including Base64. Device quotas or memory may impose lower limits. Each change rewrites a single encrypted record. Password-protected PDFs are unsupported. OCR can make mistakes. Dates and times use the device's local clock.

## Recorded walkthrough

<img src="docs/mobile.png" width="300" alt="Mobile layout">

The [MP4](https://github.com/monktelegramov/offday/releases/download/v0.1.0/OffDay-demo.mp4) and GIF show Chromium importing a synthetic ticket, checking readiness, going offline through Playwright, reloading and opening the PDF. Captions follow recorded event times.

![Offline test](docs/demo.gif)

## Build, test and host

Use Node.js 24 and npm. The initial dependency install requires internet.

```sh
npm ci
npm run build
npx playwright install --with-deps chromium webkit
npm test
npm run preview
```

On Windows use `npx playwright install chromium webkit`. Development mode uses `npm run dev`. Test the service worker using the production build. CI runs the build and Playwright before Pages deployment. Tests include offline reload, PDF, images, Russian OCR and QR, outbound request monitoring, corrupt files, wrong passphrases, simulated quota failure, expiry, backup and restore, cache loss, storage clearing, print privacy, locking and mobile profiles. Pixel 7 and iPhone 14 profiles emulate devices. Physical Android and iOS devices have not been tested.

For an alternative host, extract the release ZIP and serve the contents of dist on a dedicated HTTPS origin. Keep relative paths intact and use a trailing slash. Serve JS and MJS as JavaScript, WASM as application/wasm and the manifest as application/manifest+json. Serve the .gz model as binary without forcing Content-Encoding. Avoid HTML fallbacks for missing assets. Revalidate sw.js and index.html, deploy the complete directory together, then close all tabs and reopen online. A new origin requires archive transfer. Use localhost for local testing. Opening index.html directly cannot install the app.

Built with React, strict TypeScript, Vite, Web Crypto, IndexedDB, Service Worker, Cache Storage, PDF.js, Tesseract.js and ZXing WASM. Language data, engines and fonts ship with the build.

[MIT](LICENSE) · [Third-party notices](THIRD_PARTY.txt) · [Contributing](CONTRIBUTING.md)
