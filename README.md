# സംസാരം (Samsaram) — Malayalam AAC Web App

An offline-first **Augmentative and Alternative Communication (AAC)** web app in everyday Malayalam for people who have difficulty speaking. Built with plain HTML, CSS, and JavaScript—no framework, no build step, no backend, and no API keys.

## Features

- **Sentence bar**: Tap picture buttons to speak each word and add it to the top bar, with **Speak**, **Delete**, and **Clear** buttons.
- **Always-visible Core Words**: `ഞാൻ`, `നീ`, `വേണം`, `വേണ്ട`, `അതെ`, `അല്ല`, `സഹായം`, `മതി` stay pinned in fixed positions.
- **Everyday categories**: Quick Phrases (`പെട്ടെന്ന്`), Food (`ഭക്ഷണം`), Drink (`പാനീയങ്ങൾ`), Feelings (`വികാരങ്ങൾ`), Body & Pain (`ശരീരവും വേദനയും`), Toilet (`ടോയ്‌ലറ്റ്`), Family (`കുടുംബം`), Places (`സ്ഥലങ്ങൾ`), Activities (`പ്രവർത്തനങ്ങൾ`), Greetings (`അഭിവാദ്യങ്ങൾ`), and **My Words** (`എന്റെ വാക്കുകൾ`).
- **My Words (`+ എന്റെ വാക്കുകൾ`)**: Add custom Malayalam words/phrases with an emoji or photo (upload/camera) and optional voice recording (`MediaRecorder`). New words appear in both the selected category and **My Words**. Edit or delete anytime with confirmation.
- **Strict Malayalam Speech (`ml-IN`)**: Plays a family member's recorded voice first if available. Otherwise uses only an `ml-IN` / Malayalam Web Speech API voice. **Never** falls back to an English voice.
- **10-Second Hold Edit Mode**: Hold the Settings button (`⚙️`) for **10 seconds** (watch the circular progress ring and countdown) to unlock Settings and Edit Mode. Edit, hide, reorder buttons/categories, or record voices for any button.
- **Accessibility**: Adjustable grid size (`Large`, `Regular`, `Compact`), text size (`Normal`, `Large`, `Extra Large`), speech speed (`0.6x`–`1.4x`), High-Contrast Dark Mode, and optional English helper labels.
- **On-device Storage & Backup**: All custom words, edits, photos, recordings, and settings stay on the device using **IndexedDB**. Export and import everything as a single `.json` backup file.
- **Installable Offline PWA**: Works fully offline after the first load on Android, iOS/iPadOS, and Chromebooks.

## GitHub Pages Setup Steps (No Build Step Needed)

1. Create a new public repository on GitHub (for example, `malayalam-aac`).
2. Upload these plain files and folders to the root of your repository:
   - `index.html`
   - `manifest.webmanifest`
   - `sw.js`
   - `css/styles.css`
   - `js/words.js`
   - `js/db.js`
   - `js/speech.js`
   - `js/app.js`
   - `icons/` (all SVG and PNG icons)
   - `README.md`
3. In your GitHub repository, open **Settings** → **Pages**.
4. Under **Build and deployment** → **Source**, choose **Deploy from a branch**.
5. Select the `main` branch and `/ (root)` folder, then click **Save**.
6. Wait 1–2 minutes and open `https://<your-username>.github.io/<repo-name>/`.
7. Open the app once while online so the service worker caches everything for offline use. Tap **Install App** (or Safari **Share → Add to Home Screen** on iPhone/iPad).

> All file paths use relative URLs (`./...`), so the app works automatically under any GitHub Pages subpath.

## Editing the Built-In Malayalam Word List

All built-in core words, quick phrases, categories, and everyday words live in one file: **`js/words.js`**.
- Edit `label` to adjust spelling or local dialect phrasing.
- Keep existing `id` values unchanged if users already saved edits, photos, or recordings on their devices.
- When you update `js/words.js`, bump `CACHE_NAME` in `sw.js` (e.g., `samsaram-aac-v2`) so installed devices pick up the updated word list.

## Installing a Malayalam (`ml-IN`) Voice

- **Android phones / tablets**: Settings → System → Languages & input → Text-to-speech output → Speech services by Google → Install voice data → **Malayalam (India)**.
- **Chromebooks**: Settings → Accessibility → Text-to-Speech → Voice settings → Download a Malayalam voice if available.
- **iPhone / iPad**: Settings → Accessibility → Spoken Content → Voices → **Malayalam**.
- **Best alternative**: Hold Settings for 10 seconds → **Enter Edit Mode** → tap any button → **Record Voice**. Family recordings always play first and work 100% offline on every device.

## Backups

Open **Settings** (10-second hold) → **Export Backup (.json)** to save all custom words, edits, photos, voice recordings, and preferences. Keep a copy in Google Drive, email, or a USB drive to restore on another phone or tablet using **Import Backup (.json)**.
