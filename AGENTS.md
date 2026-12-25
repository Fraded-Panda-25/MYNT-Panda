# GEMINI.md — MYNT-Panda Development Guide

This document is the permanent AI development guide for **MYNT-Panda** (based on **MYNT: Material You New Tab**, GPL-3.0). Everything here is derived from the actual codebase.

---

## 1. Project Overview & Core Features

**MYNT-Panda** is a static, zero-build browser extension that replaces the browser's New Tab page (`index.html`) with a Material You–inspired dashboard.

### Core Features
- **Workspace Modes (`Work Mode` / `Chill Mode`)**: Segmented toggle at top-center (`#modeSegment`) that switches between Work Mode and Chill Mode, snapshotting and restoring mode-specific UI settings in `localStorage`.
- **Pomodoro Timer (Work Mode)**: Preset to 25m Focus / 5m Break, with customizable Focus (1–180 min) and Break (1–60 min) durations, a Reset button placed before the timer display, Start/Pause toggle, automatic resumption of paused Focus time after a Break, and in-card + Web `Notification` completion messages (`"Your session has completed."`, `"Your break session has completed."`).
- **Quick Shortcuts & Most Visited**: Mode-independent shortcuts (`chillPinned` / `workPinned`) with default apps seeded once on first install (Chill: YouTube, Telegram, WhatsApp, Instagram, X (Twitter), Discord; Work: Gmail, X (Twitter), Discord), custom icon upload/URL/SVG, drag-and-drop reordering, `Alt + 1–9` keyboard launch, and optional `topSites` Most Visited integration.
- **Integrated Search & Suggestions**: Multi-engine search (Google, DuckDuckGo, Bing, Brave, YouTube, Wikipedia, etc.), voice search, AI Mode button, and live search suggestions.
- **Clock, Weather & Quotes**: Analog/Digital clock, live weather (°C/°F, custom location/API key), and motivational quotes (with Daily Quote option).
- **Productivity Tools**: To-Do List (collapsible in Chill Mode, permanently expanded in Work Mode with progress bar), Bookmarks sidebar (with Favorites and Reading List), AI Tools dock, Google Apps launcher, and Microsoft Apps launcher.
- **Theming & Wallpapers**: Light/Dark/System themes, Material You accent colors, custom color picker, widget transparency, and local/daily wallpapers (stored in IndexedDB).
- **Backup & Restore**: Full export/import of `localStorage` and IndexedDB (`ImageDB`) as JSON.
- **Localization**: 33+ languages via `locales/<code>.js` and `scripts/languages.js`.

---

## 2. Folder & File Structure

```text
MYNT-Panda/
├── index.html                  # Main New Tab entry point (loads all styles, scripts, and locales)
├── style.css                   # Global stylesheet (themes, layouts, Work/Chill mode rules, Pomodoro card)
├── manifest.json               # Chromium/Chrome MV3 manifest (service_worker, optional_permissions)
├── manifest(firefox).json      # Firefox MV2 manifest (background.scripts, browser_action, gecko id)
├── privacy-policy.html         # Extension privacy policy
├── README.md                   # Project overview, screenshots, installation, supported languages
├── CHANGELOG.md                # Release history and [Unreleased] changes
├── CONTRIBUTING.md             # Contribution rules (test Chrome & Firefox, focused PRs)
├── CODE_OF_CONDUCT.md          # Contributor covenant
├── LICENSE                     # GNU General Public License v3.0
├── AGENTS.md                   # Agent-specific repo notes
├── GEMINI.md                   # This permanent AI development guide
├── scripts/
│   ├── README.md               # Guide for adding new feature scripts
│   ├── preload.js              # Synchronous <head> script to apply theme before first paint (prevents FOUC)
│   ├── languages.js            # Translation registry, number localization, RTL handling, DOM text binding
│   ├── save-load-states.js     # localStorage helpers (save/load checkbox, display, and active states)
│   ├── menu-shortcut-page.js   # Settings menu & shortcut edit page navigation
│   ├── theme.js                # Theme switching (Light/Dark/System, accent tints, custom colors)
│   ├── browser-utils.js        # Browser/OS detection (isFirefox, isChromiumBased, isMac, isDesktop) & permissions
│   ├── alert-modal.js          # Custom non-native alertPrompt() and confirmPrompt() modals
│   ├── wallpaper.js            # Wallpaper upload, IndexedDB (ImageDB) storage, and daily random images
│   ├── widgets-transparency.js # Widget opacity/transparency controls
│   ├── clock.js                # Analog and digital clock rendering
│   ├── weather.js              # Weather fetching and display
│   ├── custom-text.js          # Editable user greeting/text
│   ├── search.js               # Search bar, engine switching, direct URL navigation
│   ├── quotes.js               # Motivational quotes & daily quote logic
│   ├── shortcuts.js            # Shortcuts, default app seeding, preset icons, drag-and-drop, Most Visited
│   ├── script.js               # Tips, footer toast, dropdowns, Alt+1-9 badges & keyboard shortcuts
│   ├── search-suggestions.js   # Live search autocomplete
│   ├── ai-tools.js             # AI Tools dock & custom AI tool shortcuts
│   ├── bookmarks.js            # Bookmarks sidebar, favorites, Reading List, "Add to shortcuts"
│   ├── todo-list.js            # To-Do list, pinning, daily reset, Work Mode progress bar
│   ├── google-apps.js          # Google Apps launcher
│   ├── microsoft-apps.js       # Microsoft Apps launcher
│   ├── workspace-mode.js       # Work Mode / Chill Mode switching, settings snapshots, Pomodoro Timer
│   ├── voice-search.js         # Voice search integration
│   ├── backup-restore.js       # JSON backup/restore for localStorage + IndexedDB
│   └── background.js           # Extension background script (onInstalled, uninstall URL, keyboard commands)
├── locales/                    # 33+ language files (const <code> = { ... };) + locales/README.md
├── svgs/                       # Static SVG icons (do not delete)
├── favicon/                    # Extension icons (icon16.png, icon48.png, icon128.png)
├── images/                     # Loading.png
├── fonts/                      # Poppins-Regular.ttf
├── docs/                       # feedback.html, Get_WeatherAPI_Key.html, whats-new.html
└── tools/                      # languagesAnalysis.html (compares locale keys against locales/en.js)
```

---

## 3. Technologies & Dependencies

- **Vanilla HTML5, CSS3, and Plain Browser JavaScript (ES6+)**: No Node.js runtime dependency, no bundler (Webpack/Vite), no package manager (`package.json`), and no CSS preprocessor.
- **Browser Extension APIs**:
  - Chromium: **Manifest V3** (`chrome.runtime`, `chrome.commands`, `chrome.tabs`, `chrome.permissions`, `chrome.topSites`, `chrome.bookmarks`, `chrome.readingList`, `chrome.search`).
  - Firefox: **Manifest V2** (`browser.*` / `chrome.*` compatible APIs).
- **Client-Side Storage**:
  - `localStorage` for all user preferences, mode snapshots, shortcuts, to-dos, and Pomodoro durations.
  - `IndexedDB` (`ImageDB`) for uploaded wallpaper blobs.
- **Web APIs**: `Notification` API (Pomodoro completion), `FileReader`, Drag and Drop API, `CustomEvent`.

---

## 4. Architecture & Key Relationships

- **Global Script Loading**: Scripts are loaded via `<script defer src="scripts/...">` in `index.html` (except `scripts/preload.js`, which runs synchronously in `<head>`). Scripts are **not** ES modules; they share globals (e.g., `currentLanguage`, `translations`, `getTranslation`, `localizeNumbers`, `alertPrompt`, `confirmPrompt`, `getWorkspaceMode`, `addNewShortcut`).
- **Background ↔ New Tab**: `scripts/background.js` runs in the extension service worker (MV3) / background page (MV2). Because MV3 service workers have no `localStorage`, all `localStorage`-backed initialization (such as seeding default shortcuts) runs in the New Tab page scripts.
- **Workspace Mode Isolation**: `scripts/workspace-mode.js` manages `workspaceMode` (`"chill"` default or `"work"`). Switching modes snapshots `MODE_SETTING_KEYS` into `chillModeSettingsSnapshot` / `workModeSettingsSnapshot` and reloads. Shared user data (`shortcuts`, `todoList`, `pomodoroFocusMinutes`, `pomodoroBreakMinutes`) is intentionally excluded from `MODE_SETTING_KEYS`.
- **Shortcuts & Mode Independence**: `scripts/shortcuts.js` stores shortcuts by index (`shortcutName0..N`, `shortcutURL0..N`, `shortcutIcon0..N`, `shortcutWorkPinned0..N`, `shortcutChillPinned0..N`, `shortcutAmount`). `seedDefaultShortcutsIfNeeded()` seeds default Chill and Work apps once (`defaultShortcutsSeeded = "1"`) and safely appends missing defaults on existing installations without overwriting user data.
- **Localization**: `locales/*.js` load before `scripts/languages.js`. On `window.onload`, `languages.js` applies translations to element IDs listed in `elementIds`. Dynamic components (like Pomodoro mode labels) re-render on `window.addEventListener("load", ...)` after `languages.js` finishes.

---

## 5. Coding Conventions & Guidelines

- **License Header**: Include the GPL-3.0 header at the top of `scripts/*.js` files.
- **No Unnecessary Edits**: Avoid formatting-only changes or "Format Document" diffs (`CONTRIBUTING.md`).
- **Manifest Sync**: Keep `manifest.json` (MV3) and `manifest(firefox).json` (MV2) aligned on name, version, commands, icons, and permissions (accounting for platform-required differences).
- **Firefox User-Gesture Rule**: In `scripts/browser-utils.js`, call `permissions.request` without a prior `await` to preserve Firefox user-gesture requirements.
- **Changelog**: Document user-visible changes under `[Unreleased]` in `CHANGELOG.md`.

---

## 6. Build, Run & Verification Instructions

There is **no build step** and **no automated test suite**.

- **Syntax Check (optional)**: `node --check scripts/<file>.js`
- **Run in Chromium (Chrome/Edge/Brave)**:
  1. Open `chrome://extensions` and enable **Developer mode**.
  2. Click **Load unpacked** and select the repository root (uses `manifest.json`).
- **Run in Firefox**:
  1. Temporarily copy/replace `manifest.json` with `manifest(firefox).json`.
  2. Open `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on** → select `manifest.json`.
  3. Restore the Chromium `manifest.json` afterward.
- **Locale Check**: Open `tools/languagesAnalysis.html` in a browser to compare locale keys against `locales/en.js`.

---

## 7. Known Limitations & Implementation Details

- **No ES Modules / No Bundler**: All `scripts/*.js` files share the global scope; avoid top-level variable collisions by wrapping module logic in IIFEs or `DOMContentLoaded` listeners and explicitly attaching shared helpers to `globalThis` when needed.
- **Theme Preload Duplication**: `scripts/preload.js` intentionally duplicates theme-application logic from `scripts/theme.js` to prevent a flash of unstyled content (FOUC) before `DOMContentLoaded`.
- **`localStorage` Quota**: Custom shortcut icons (data URLs/SVGs) are saved inside `try/catch` blocks in `scripts/shortcuts.js` to handle `QuotaExceededError` gracefully.
- **PowerShell `rg` Note on Windows**: When using PowerShell on Windows, `rg.ps1` may be blocked by execution policy; use `Select-String` or `Get-ChildItem` for searching.

<!-- BEGIN AGENT KANBAN — DO NOT EDIT THIS SECTION -->
## Agent Kanban

Read `.agentkanban/INSTRUCTION.md` for task workflow rules.
Read `.agentkanban/memory.md` for project context.

If a task file (`.agentkanban/tasks/**/*.md`) was referenced earlier in this conversation, re-read it before responding and always respond in and at the end the task file.
<!-- END AGENT KANBAN -->
