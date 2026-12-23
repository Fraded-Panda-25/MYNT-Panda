<!-- BEGIN AGENT KANBAN — DO NOT EDIT THIS SECTION -->
## Agent Kanban

Read `.agentkanban/INSTRUCTION.md` for task workflow rules.
Read `.agentkanban/memory.md` for project context.

If a task file (`.agentkanban/tasks/**/*.md`) was referenced earlier in this conversation, re-read it before responding and always respond in and at the end the task file.
<!-- END AGENT KANBAN -->

# MYNT (Material You New Tab) — agent notes

Static browser-extension new tab page (no package manager, no build/bundle, no automated test/lint). Main entry: `index.html` (+ `style.css`, `scripts/*.js`, `locales/*.js`). Load it as an unpacked extension to run.

## Run / verify (manual)
- No `npm`/build commands. Test by loading the extension:
  - Chromium (Chrome/Edge/Brave): `chrome://extensions` → Developer mode → Load unpacked → repo root (uses `manifest.json`, MV3).
  - Firefox: copy/rename `manifest(firefox).json` to `manifest.json` (temporarily) then `about:debugging#/runtime/this-firefox` → Load Temporary Add-on → that `manifest.json`. Restore the Chromium manifest after.
- Per `CONTRIBUTING.md`: test changes in both Chrome and Firefox; avoid formatting-only/no-op edits; keep PRs focused.

## Manifests (keep in sync)
- `manifest.json` = Chrome/Chromium (MV3, `service_worker` background, `action`, `optional_host_permissions`/`optional_permissions` incl. bookmarks/favicon/topSites/readingList/search suggestions hosts).
- `manifest(firefox).json` = Firefox (MV2, `background.scripts`, `browser_action`, gecko id/data_collection_permissions). Names/versions/commands/icons/permissions must stay aligned with the Chromium manifest (except platform-required differences). `scripts/background.js` is shared.

## Code conventions (repo-specific)
- Plain browser JS loaded via `<script>` tags in `index.html` (not ES modules); scripts share globals. Keep new code consistent with existing style; add the GPL header used in other `scripts/*.js` files.
- `scripts/preload.js` runs synchronously in `<head>` to apply theme before first paint — keep it lightweight and consistent with `scripts/theme.js` (they duplicate theme-apply logic intentionally).
- Shared browser/permission helpers: `scripts/browser-utils.js` (`isFirefox`/`isChromiumBased`/`isMac`/`isDesktop`, `requestOptionalPermission` — call `permissions.request` without a prior await to preserve Firefox user-gesture). Settings persistence is via `localStorage` helpers in `scripts/save-load-states.js`.
- Keyboard commands are defined in both manifests and routed in `scripts/background.js` → message to the active new-tab page (`scripts/script.js`).

## Adding a feature / script
- Add `scripts/<feature>.js`, then include it in `index.html` under `<!-- SCRIPTS -->` (usually `defer`, matching neighbors). Follow `scripts/README.md`.
- Update `CHANGELOG.md` under `[Unreleased]` for user-visible changes.

## Localization
- Strings live in `locales/<code>.js` as `const <code> = { ... };` (see `locales/en.js` for keys). Register in `scripts/languages.js`: add to `translations`, and update `menuWidths`/`numberMappings`/`rtlLanguages` only when needed.
- Also add the `<script src="locales/<code>.js"></script>` tag in `index.html` (locale scripts load before `languages.js` applies them) and keep README language table/count in sync when adding a language.
- `tools/languagesAnalysis.html` compares locale keys against `en.js` (open in browser) — use it to spot missing/extra keys.

## Other references
- `CONTRIBUTING.md` and `scripts/README.md` for contribution rules; `docs/` for release/translation notes; `.vscode/settings.json` only defines cSpell words. No CI workflows in repo.
