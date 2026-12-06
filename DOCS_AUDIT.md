# Documentation audit — CyberLauncher

Audit date: 2026-12-06. Version audited: 1.17.0 (`package.json`), HEAD `a6574ce`.

**Status: applied.** The maintainer approved the 24 edits on 2026-12-06. Findings 1-26 and 30 were fixed in
the same working session in `README.md`, `README.es.md`, the `docs/` pages listed below and the sibling wiki
checkout. The item bodies keep the original "current text" so the report still documents what was wrong.
Two decisions were recorded: folder drag & drop is implemented, and the Spanish tab label is
`RESPALDO Y DATOS`.

A first follow-up commit (`2bd022e`) resolved finding 10 by rejecting folder drops. The maintainer then chose
the opposite outcome, so a second change implements real folder support: the main process reports
`isDirectory` and keeps the folder name intact (a folder such as `v1.2` is no longer truncated to `v1`), and
the renderer opens the Add drawer with the folder path and its shell icon. Launching such a shortcut opens
the folder in Explorer, and elevation is skipped for it. `shared/drop-target.ts` holds the naming rule and
`tests/drop-target.test.ts` covers files, shortcuts, folders and unresolved drops.

Scope: README, README.es.md, docs/, CHANGELOG.md, PRIVACY/AI-DISCLOSURE, wiki checkout (`../CyberLauncher.wiki`), release template and workflow docs.
No application code was modified by the audit itself; the folder-drop follow-up is recorded in item 10.

A documentation guard now prevents the same drift from returning: `npm run docs:check`
(`scripts/check-docs.mjs`, covered by `tests/check-docs.test.mjs`) fails on a broken relative link or
anchor, a quoted catalog key missing from `shared/i18n/locales/en.json`, and a quoted settings-tab name
that is not a `tab_*` label. It runs in `tests.yml` and in `scripts/smoke.mjs`.

## How this audit was performed

Every claim was compared against the current source, not against earlier notes. The main evidence sources were
`src/App.tsx` (keyboard handlers, settings map, feature conditions), `electron/main.ts` and `electron/updater.ts`,
`shared/` (categories, default apps, backup, indexer, i18n), `package.json`/`electron-builder.cjs`,
`.github/workflows/*`, and the six JSON catalogs. Git history was used to date stale statements where the
current code alone could not explain when a documented surface disappeared.

Confidence labels: **Confirmed** means the mismatch was verified in code or files. **(minor)**, **(wording)**,
**(structure)** and **(historical)** qualify the kind of change, not the certainty. Three entries are marked
**Confirmed correct**: they were checked and need no edit, and are listed so the audit is not read as
"these areas were skipped".

---

## P0 — Wrong or missing, affects users today

### 1. README claims `>` opens the terminal; that trigger no longer exists — Confirmed

- Files: `README.md:64`, `README.es.md:64`
- Current text (EN): "Type `>` and the same panel becomes a real PowerShell or CMD session;"
- Current text (ES): "Escribe `>` y el mismo panel se convierte en una sesión real de PowerShell o CMD;"
- Evidence: the `>` branch was removed in commit `ebded8e` ("Move terminal access to header actions", 2026-10-04). `src/App.tsx` has no `startsWith('>')` handler in the search `onChange` (line ~8463), and the only terminal entry points are `Ctrl+J`, the titlebar button and the More menu (`openTerminal` at `src/App.tsx:6537`).
- Proposed (EN): "Press `Ctrl+J` and the same panel becomes a real PowerShell or CMD session;"
- Proposed (ES): "Pulsa `Ctrl+J` y el mismo panel se convierte en una sesión real de PowerShell o CMD;"

### 2. README states the top bar shows CPU usage; it shows only RAM and disk — Confirmed

- Files: `README.md:64`, `README.md:100`, `README.md:139`, `README.es.md:64`, `README.es.md:100`, `README.es.md:139`
- Current text (EN, line 139): "**System Monitor**: Real-time RAM, CPU, and disk usage in the top bar"
- Evidence: `SystemMonitor` renders `getSystemInfo().memory.percent` only (`src/App.tsx:485-523`). The `get-system-info` handler returns `cpu: { model, cores }` with no utilization value (`electron/main.ts:4591-4611`). The header renders `SystemMonitor` (RAM) and `DiskMonitor` (disk) (`src/App.tsx:8718-8721`). The CPU card in the HUD shows the model and core count, not a percentage.
- Proposed (EN line 139): "**System Monitor**: Real-time RAM and disk usage in the top bar, with RAM, processor and uptime details in the System HUD"
- Proposed (ES line 139): "**Monitor del sistema**: uso de RAM y disco en tiempo real en la barra superior, con detalles de RAM, procesador y tiempo de actividad en el HUD del sistema"
- Also adjust the two introductory mentions to "RAM and disk in the top bar" / "RAM y disco en la barra superior".

### 3. Six-language claim in the README and wiki matches the registry — Confirmed correct

- Files: `README.md:149`, `README.es.md:149`, `../CyberLauncher.wiki/Home.md:23`, `../CyberLauncher.wiki/Languages-and-Localization.md:5`
- Current text (EN): "**Six-language UI & Text Menu**: English, Spanish, German, French, Italian, and Portuguese (Brazil)…"
- Evidence: `shared/i18n/languages.json` lists exactly those six, all six catalogs exist with 1,213 keys each, `electron-builder.cjs` derives `installerLanguages` from the same registry, and the README's own caveat about the pending visual review matches `SUITE-I18N.md`. The claim is accurate.
- Recorded as checked and correct. No edit.

### 4. README says the installer is "NSIS" but the release also ships a portable target and the build scripts differ — Confirmed (minor)

- Files: `README.md:221`, `README.es.md:221`
- Current text (EN): "- **Installer:** electron-builder (NSIS)"
- Evidence: `electron-builder.cjs` declares both `nsis` and `portable` targets for x64, and the release workflow uploads `CyberLauncher-Portable-*.exe` (`.github/workflows/release.yml:180-200`). Saying only "NSIS" understates what users download.
- Proposed (EN): "- **Packaging:** electron-builder (NSIS installer and portable executable)"
- Proposed (ES): "- **Empaquetado:** electron-builder (instalador NSIS y ejecutable portátil)"

### 5. Build prerequisite says Node.js v18+, but the package requires Node 22.12+ — Confirmed

- Files: `README.md:251`, `README.es.md:251`, `../CyberLauncher.wiki/Installation-and-Setup.md:54`, `../CyberLauncher.wiki/Installation-and-Setup-es.md:54`
- Current text: "- [Node.js](https://nodejs.org/) v18+"
- Evidence: `package.json:7-9` declares `"engines": { "node": ">=22.12.0" }`. `docs/dependency-security.md:14` and `:36` already document that the build requires Node 22.12 or newer because ASAR is ESM-only. A developer on Node 18 will fail at install or build.
- Proposed (all four files): "- [Node.js](https://nodejs.org/) 22.12 or newer" / "- [Node.js](https://nodejs.org/) 22.12 o posterior"

### 6. Spanish wiki pages use two different names for the Backup tab — Confirmed

- Files: `../CyberLauncher.wiki/Settings-es.md:5` uses `RESPALDO Y DATOS`; `../CyberLauncher.wiki/Backup-es.md:5,27,33`, `../CyberLauncher.wiki/FAQ-es.md:124`, `../CyberLauncher.wiki/Organization-es.md:59` and `../CyberLauncher.wiki/Installation-and-Setup-es.md:36` use `COPIAS Y DATOS`
- Evidence: `shared/i18n/locales/es.json:tab_backup = "RESPALDO Y DATOS"`, so the shipped UI says `RESPALDO Y DATOS`. Five wiki paths point at a label that does not exist in the app, and a user following them will look for a tab that is not there.
- Proposed: replace `COPIAS Y DATOS` with `RESPALDO Y DATOS` in the five Spanish wiki files, and add `RESPALDO Y DATOS` to any future Spanish page that names the tab. English pages already say `BACKUP & DATA` consistently.
- Note: this item was previously folded into the tab-inventory row; it is a distinct user-facing navigation error and ranks with the other P0 items.

### 7. Wiki still documents the removed "WS SCANNER" settings page — Confirmed

- Files: `../CyberLauncher.wiki/FAQ.md:31`, `../CyberLauncher.wiki/FAQ.md:115`, `../CyberLauncher.wiki/FAQ.md:118`, `../CyberLauncher.wiki/Launch-and-Search.md:98`, `../CyberLauncher.wiki/Launch-and-Search.md:107`, and the Spanish counterparts
- Current text (FAQ EN:31): "Go to `Settings → WS SCANNER → SCAN WINDOWS STORE`, then **IMPORT**."
- Evidence: no `WS SCANNER` string or settings tab exists (`grep` over `src`, `shared`, `electron` and the catalogs returns nothing). Store import is now a standalone branded dialog opened from the Add drawer card, the titlebar package button (`src/App.tsx:9239`), the More menu (`:9686`), the Command Palette (`:6589`) and `StoreImporterCard`.
- Proposed (FAQ EN:31): "Yes. CyberLauncher scans for installed UWP / MSIX apps, extracts clean icons from manifests, and launches them via AUMID. Open **Import Microsoft Store apps** from the Add drawer, the titlebar package button, `More options (⋯)`, or the Command Palette, then choose the apps to add."
- Proposed (FAQ EN:115 and :118): replace `Settings → WS SCANNER → SCAN WINDOWS STORE` with `More options (⋯) → Import Microsoft Store apps`.
- Proposed (Launch-and-Search EN:98-107): replace the whole "WS Scanner" table with a description of the import dialog (`Import Microsoft Store apps`, search box `Search installed apps`, per-session category, duplicate merging, recovery modal for missing packages).

### 8. Wiki says the UI scale is a global zoom in Appearance; that control does not exist — Confirmed

- Files: `../CyberLauncher.wiki/Customization.md:54`, `../CyberLauncher.wiki/Customization-es.md:54`, `../CyberLauncher.wiki/FAQ.md:79`, `../CyberLauncher.wiki/FAQ-es.md:79`, `../CyberLauncher.wiki/Home.md:29`, `../CyberLauncher.wiki/Home.md:61`, `README.md:101`, `README.md:148`, `README.es.md:101`, `README.es.md:148`
- Current text (Customization EN:54): "| **INTERFACE SCALE** | `Settings → APPEARANCE` | `Adjust the global rendering scale of CyberLauncher UI` (whole-interface render scale) |"
- Evidence: the catalog still contains `app_scale` / `app_scale_desc`, but no source file reads them (`grep -rn "app_scale" src shared electron` returns zero hits). The Appearance tab renders one slider only, `general_scale` bound to `cardScale` (`src/App.tsx:11547-11560`), and `CARD SIZE GRID SCALE` is in Appearance, not in General. `cardScale` only changes grid card sizing (`src/App.tsx:9254-9374`).
- Proposed (wiki FAQ EN:79): "One slider: `Settings → APPEARANCE → CARD SIZE GRID SCALE` adjusts card density. There is no separate whole-interface zoom."
- Proposed (wiki Customization EN:49-56): keep one row, `CARD SIZE GRID SCALE` at `Settings → APPEARANCE`, and delete the `INTERFACE SCALE` row and the `0.8×/1.0×/1.2×/1.4×` note.
- Proposed (README EN:148): "- **Card Scale**: Adjust grid card size to view more or fewer shortcuts without scrolling"
- Proposed (README EN:101): remove "UI scale" and keep "background images, gradients, glass effects, opacity".

### 9. README and wiki say the sidebar collapses "or on hover"; hover does not collapse it — Confirmed

- Files: `README.md:118`, `README.es.md:118`, `../CyberLauncher.wiki/Organization.md:103`
- Current text (EN): "- **Collapsible Sidebar**: Collapse category sidebar to a compact 52px icon rail with `Alt+B` or hover"
- Evidence: `leftSidebarCollapsed` changes only on `Alt+B` (`src/App.tsx:7416-7420`), the two rail chevron buttons (`:8036`, `:8061`), config/restore/factory reset, and one collapse after a launch. The `<aside>` at `src/App.tsx:8002-8006` has no `onMouseEnter` handler; the only `onMouseEnter` hooks nearby belong to the search guide and the result rows. Hover assists CyberBot, not the sidebar.
- Proposed (EN): "- **Collapsible Sidebar**: Collapse the category sidebar to a compact 52px icon rail with `Alt+B` or the rail chevron"
- Proposed (ES): "- **Barra lateral colapsable**: contrae la barra de categorías a un riel compacto de 52px con `Alt+B` o el chevron del riel"

### 10. README says drag & drop accepts folders; the drop path only builds single-file shortcuts — Confirmed

- Files: `README.md:158`, `README.es.md:158`, `../CyberLauncher.wiki/FAQ.md:40`, `../CyberLauncher.wiki/Organization.md:90`
- Current text (EN): "- **Drag & Drop from Explorer**: Drag applications, folders, or files directly into the launcher to create instant shortcuts"
- Evidence: `handleSystemDrop` (`src/App.tsx:7845-7905`) reads `e.dataTransfer.files[0]`, names the shortcut from the file basename, and calls `resolveFilePath`. `resolvePathAndTarget` (`electron/main.ts`) never checks `isDirectory`, so a dropped folder yields a path and a generated icon but no folder-specific handling. The wiki even states the opposite ("Folders cannot be added by drag & drop", `FAQ.md:40`, `Organization.md:90`). One of the two claims is wrong; only one can be correct.
- Proposed (recommended, matches the implementation): README EN: "- **Drag & Drop from Explorer**: Drag a file or shortcut from Explorer into the launcher to create a shortcut; add folders through the Add drawer or the indexer."
- Proposed (wiki): keep the "folders cannot be dragged" wording and remove it as a surprise; make both pages consistent.
- **Resolution (maintainer choice): the opposite of the proposal.** Folder drops are supported instead of
  documented as unsupported. `resolve-full-file-info` reports `isDirectory`, a folder keeps its full name,
  the drop opens the Add drawer with the folder path and shell icon, launching opens it in Explorer and the
  elevation switch is skipped. README, both wiki pages and the six `drag_overlay_desc` catalogs now describe
  the same behavior.

### 11. README Power Hub says "10s safety confirmation modal"; the modal has no countdown — Confirmed

- Files: `README.md:140`, `README.es.md:140`, `../CyberLauncher.wiki/Home.md:26`, `../CyberLauncher.wiki/Home-es.md:26`
- Current text (EN): "- **System Power Hub**: Fast access to Shutdown, Restart, Sleep, and Lock with a 10s safety confirmation modal"
- Evidence: `powerConfirmAction` opens a confirmation modal (`src/components/AppConfirmModals.tsx:491-600`) where the user picks `Immediately`, `5/10/15/30 min`, `custom minutes`, or applies now. There is no 10-second auto-countdown. A scheduled action does show a countdown chip after confirmation (`src/App.tsx:3108-3120`), which is a different thing.
- Proposed (README EN:140): "- **System Power Hub**: Fast access to Shutdown, Restart, Sleep, Sign out, and Lock with a confirmation modal that can apply the action immediately or after a chosen delay"
- Proposed (wikis, Home): "system power hub with a confirmation and optional delay".
- Also note the README omits **Sign out**, which the modal and the catalog include (`power_action_signout`).

### 12. Tray menu documentation predates the flyout rework — Confirmed

- Files: `../CyberLauncher.wiki/System-Tray.md:20-35`, `../CyberLauncher.wiki/System-Tray-es.md:20-35`
- Current text (EN): lists `Help` and `More from CyberGems` as plain menu items opening "flyouts".
- Evidence: the current menu builds the recents flyout, help flyout and suite flyout with dwell hover, click toggling, edge placement and keyboard navigation (`public/tray/tray-menu.js`, commit `e00d485` removed the redundant submenu titles). The table is broadly right but still describes `Recent Shortcuts` as "the four most recent launches" plus a separate "View all recent (n)"; the code renders four inline rows and shows the flyout entry only when `recents.length > 4` (`public/tray/tray-menu.js:372-396`). The brand header always renders the version (`public/tray/tray-menu.js:265`), so the "opens About when a version is present" caveat is unnecessary.
- Proposed: add a sentence that the flyout entry appears only with more than four recents, and state that the tray is an HTML window with dwell-hover submenus, keyboard arrows and monitor-edge placement.

### 13. Wiki says `About → Open folder` reveals the data folder; the button lives in Settings — Confirmed

- Files: `../CyberLauncher.wiki/Installation-and-Setup.md:120`, `../CyberLauncher.wiki/Installation-and-Setup-es.md:120`
- Current text (EN): "`About → Open folder` reveals it in Explorer; `About → Copy diagnostics` copies environment info for bug reports."
- Evidence: `openDataFolder` is invoked from Settings → Backup & Data → Storage & Diagnostics (`src/App.tsx:13210`), labelled `sys_data_dir_btn`. `About` has `Copy diagnostics` (`src/AboutModal.tsx:396-402`) but no `Open folder` action; `about_open_folder` exists in the catalogs and is unused in `AboutModal.tsx`.
- Proposed (EN): "`Settings → BACKUP & DATA → STORAGE & DIAGNOSTICS → Open folder` reveals it in Explorer; `About → Copy diagnostics` copies environment info for bug reports."

### 14. `docs/settings-search.md` says `Ctrl+F` "does not intercept shortcut recording"; that guard is real but the wording is inverted — Confirmed (wording)

- Files: `docs/settings-search.md:18`, `docs/settings-search.es.md:18`
- Current text (EN): "`Ctrl+F` focuses and selects the settings query. It does not intercept shortcut recording or a separate dialog."
- Evidence: `SettingsSearch.tsx:82-90` only handles `Ctrl+F` when the event target is inside `.settings-panel` and not `defaultPrevented`. Shortcut recording and dialogs set their own handlers first, so the statement is true; but "does not intercept" reads as "is not available during recording", which is also true. No change strictly required; flagging because the sentence is ambiguous and the Spanish mirrors it.
- Proposed (EN): "`Ctrl+F` focuses and selects the settings query. It stays out of the way while a shortcut is being recorded or another dialog is open."
- Proposed (ES): "`Ctrl+F` enfoca y selecciona la consulta. No interfiere mientras se graba un atajo ni cuando hay otro diálogo abierto."

### 15. Undocumented environment variables and CLI flags — Confirmed

- Files: `README.md` (build section), `docs/` (no env reference page)
- Evidence: the code reads `CYBERLAUNCHER_USER_DATA_DIR` (`electron/main.ts:74`), `PORTABLE_EXECUTABLE_DIR` (`:83`), `PORTABLE_EXECUTABLE_FILE` (`:557`), `VITE_DEV_SERVER_URL` (`vite.config.ts:41`), `DISABLE_HMR` (`vite.config.ts:73`), and the `--start-minimized` flag (`electron/main.ts:519-536`). Only `TEST_STORE_APP_ID` is documented (`docs/store-app-launch.md:19`). `CYBERLAUNCHER_USER_DATA_DIR` is what `scripts/capture-shots.mjs` and `record-demo.mjs` depend on, so contributors cannot reproduce the screenshot pipeline from the documentation.
- Proposed: add a short "Development environment variables" table to `README.md` (or a new `docs/development-env.md`) listing each variable, its purpose, and an example: `CYBERLAUNCHER_USER_DATA_DIR` (isolated profile for screenshots/demos), `PORTABLE_EXECUTABLE_DIR` (portable data folder, set by electron-builder), `DISABLE_HMR=true` (disable Vite HMR), `VITE_DEV_SERVER_URL` (override dev server URL), `--start-minimized` (boot to tray).

### 16. Release template still carries 1.17.0 notes and mismatched key counts — Confirmed

- Files: `.github/release-template.md:12-35`
- Current text: the template's `changelog-summary` and highlights are the 1.17.0 text.
- Evidence: the template is the source for the next release; the workflow does not rewrite the highlights (`.github/workflows/release.yml:129-160` only substitutes version and hashes). Per the repository policy, the template must be rewritten for each release, so this is expected between releases, not a defect. Flagging only because the audit asked about release docs: the file is correct as a placeholder but will publish stale notes if a tag is pushed without editing it.
- Proposed: no change now; add a checklist note in the audit result rather than altering the template, which the release policy already covers.

### 17. CHANGELOG omits the six-language migration and tray flyout rework — Confirmed

- Files: `CHANGELOG.md:5-27` (latest section is 1.17.0)
- Evidence: commits `a29fb65` (six UI locales), `a3fa6f7` (multilingual settings search), `e00d485` (tray flyout rework), `71594d1` (serialized config saves), `4394768` (missing UWP icons) and `1926ab2` (Dogecoin) all land after the 1.17.0 section and have no `[Unreleased]` entry. The repository policy says no `[Unreleased]` section and a new section per release, so this is consistent until 1.18.0 is cut. No defect, recorded so it is not mistaken for missing history.

---

## P1 — Misleading or stale, lower user impact

### 18. `docs/i18n-migration-plan.md` and `docs/i18n-linguistic-review.md` quote a key count that no longer matches the catalogs — Confirmed

- Files: `docs/i18n-migration-plan.md:308`, `docs/i18n-migration-plan.md:378`, `docs/i18n-linguistic-review.md:13`, `docs/i18n-linguistic-review.md:17-20`, `../SUITE-I18N.md:20`
- Current text: "1,198 keys each" and "4,792 target entries" (four non-EN/ES catalogs × 1,198).
- Evidence: all six catalogs currently have **1,213** keys (`node -e` over `shared/i18n/locales/*.json`). `SUITE-I18N.md:20` says 1,208. None of the three numbers is current.
- Proposed: "1,213 keys each" in the migration plan and linguistic review, "4,852 target entries", and update the suite status row to 1,213. Note that the migration plan and linguistic review are dated snapshots; if they are intended as historical records, add "at the time of the audit" instead of rewriting them.

### 19. `docs/i18n-migration-plan.md` lists only the review entry, not the review host that loads it — Confirmed (minor)

- File: `docs/i18n-migration-plan.md:51`
- Current text: "`vite.config.ts`; root HTML files; `src/cyberbot-review.tsx`; `.github/workflows/tests.yml`, `release.yml`"
- Evidence: `src/cyberbot-review.tsx` exists and `cyberbot-review.html` loads it, so the reference is valid. What the line omits is `scripts/cyberbot-review.mjs` and `scripts/cyberbot-review-host.cjs`, which build the isolated profile and start the window. The row is a surface inventory, so the omission is a completeness nit, not a broken path.
- Proposed: "`vite.config.ts`; root HTML files; `src/cyberbot-review.tsx` with `scripts/cyberbot-review.mjs`; `.github/workflows/tests.yml`, `release.yml`".

### 20. `docs/cyberbot-workflow.md` mixes languages in the Spanish half — Confirmed (structure)

- File: `docs/cyberbot-workflow.md:1-45`
- Current text: the file is one page with a Spanish section and an English section, unlike every other `docs/*.md` pair.
- Evidence: the repository convention is `<page>.md` plus `<page>.es.md` with the same headings (see `category-names`, `settings-search`, `cyberbot-behavior`). This file has no `.es.md` sibling.
- Proposed: split into `docs/cyberbot-workflow.md` (English) and `docs/cyberbot-workflow.es.md` (Spanish), keeping the same heading structure, or explicitly label the page as bilingual if the split is not wanted.

### 21. `docs/cyberbot-design-review.md` is a single-language historical log — Consistent, but undocumented as such

- File: `docs/cyberbot-design-review.md:1-218`
- Evidence: it is an internal verification log, and `docs/cyberbot-workflow.md` links to it in both halves. It has no Spanish counterpart, unlike the other docs pairs.
- Proposed: add one line to the file's intro stating that it is an English-only internal log and is intentionally not translated. No content change.

### 22. README architecture tree is missing the components the README itself relies on — Confirmed

- Files: `README.md:224-243`, `README.es.md:224-243`
- Current text: the tree lists `App.tsx`, `main.tsx`, `index.css`, `locales.ts`, `AboutModal.tsx`, `Tooltip.tsx`, and one script.
- Evidence: `src/` also contains `CyberTerminal.tsx`, `CommandPalette.tsx`, `UpdateNotice.tsx`, `releaseNotes.ts`, `settingsSearch.ts`, `launchFlow.ts`, `useUpdateNotice.ts` and `components/` (settings, companion, store importer). `electron/` also contains `uwp-icon.ts`, `hotspot-gesture.ts`, `windows-hotspot-cursor.ts`, `tray-tooltip.ts`, `system-alerts.ts` and `native/`. The tree presents itself as the project map and omits most of it.
- Proposed: either mark the tree as a partial overview ("Representative files") or add the missing entries (`components/`, `CyberTerminal.tsx`, `UpdateNotice.tsx`, `electron/uwp-icon.ts`, `electron/hotspot-gesture.ts`).

### 23. README "Installer will be in the `release/` directory" is true, but `npm run build:electron` builds all targets — Confirmed (minor)

- Files: `README.md:263-269`, `README.es.md:263-269`
- Current text: "```bash\nnpm run build:electron\n```\n\nThe installer will be in the `release/` directory."
- Evidence: `build:electron` runs `vite build && electron-builder`; `electron-builder.cjs` builds both `nsis` and `portable`, so the output folder contains both `CyberLauncher-Setup-*.exe` and `CyberLauncher-Portable-*.exe`. The singular "installer" understates the output.
- Proposed (EN): "The NSIS installer and the portable executable are written to `release/`."

### 24. `npm run lint` is described as "Lint" but is a typecheck — Confirmed (wording)

- Files: `README.md:271-275`, `README.es.md:271-275`
- Current text (EN): "#### Lint\n\n```bash\nnpm run lint\n```"
- Evidence: `package.json` maps `lint` to `tsc --noEmit`; there is no ESLint or other linter. Naming it "Lint" is inaccurate and hides that no style/lint rules run.
- Proposed (EN): "#### Type check" with "Runs `tsc --noEmit`."
- Proposed (ES): "#### Verificación de tipos" con "Ejecuta `tsc --noEmit`."

### 25. `docs/store-app-launch.md` says a new installer was not generated — Confirmed (historical, now stale)

- File: `docs/store-app-launch.md:21`
- Current text: "A new installer/portable executable was not generated for this fix."
- Evidence: the document is a verification record tied to a specific fix, and releases have shipped since (`v1.17.0`, and the current tree has post-tag commits). The sentence is true for that fix but misleading in a current docs folder.
- Proposed: keep it, but prefix the Verification paragraph with "At the time of this change (historical record):" or move the file to `docs/history/`.

### 26. Wiki Home says the data file lives at `%APPDATA%/CyberLauncher/cyber-launcher-config.json`; portable builds use a `data` folder — Confirmed (incomplete)

- Files: `../CyberLauncher.wiki/Home.md:44`, `../CyberLauncher.wiki/Home-es.md:44`
- Evidence: `electron/main.ts:83-91` redirects `userData` to `<portable dir>/data` when `PORTABLE_EXECUTABLE_DIR` is set. `PRIVACY.md:5` documents both paths; the wiki Home mentions only the installed path.
- Proposed: add "(portable builds: `data\` next to the executable)" / "(versión portátil: `data\` junto al ejecutable)".

### 27. `docs/settings-search.md` claims a "complete visual review" caveat that is now duplicated across three files — Consistent (no fix)

- Files: `docs/settings-search.md:31-38`, `docs/i18n-migration-plan.md:367-436`, `README.md:150`
- Evidence: all three state the same pending-visual-review limitation in similar words. Not an error; flagging duplication so it is not reintroduced in a fourth place.

### 28. Wiki `Keyboard-Shortcuts` lists `Ctrl+Shift+N` and `Ctrl+Shift+C/V` as exceptions to the one-modifier rule — Confirmed consistent

- Files: `../CyberLauncher.wiki/Keyboard-Shortcuts.md:11`
- Evidence: the app implements exactly those chords (`src/App.tsx:7492-7498` for new category, `src/CyberTerminal.tsx:104-116` for terminal copy/paste), and the project's shortcut policy exempts platform-fixed chords. No change required.

---

## P2 — Low impact, wording, or documentation hygiene

### 29. Spanish wiki "Backup" references — folded into item 6

This was a duplicate of item 6. The five Spanish pages that name `COPIAS Y DATOS` are listed there and are
fixed by the same search-and-replace. Kept in the numbering so the count stays stable; no separate edit.

### 30. README "Why CyberLauncher?" table repeats "RAM, CPU and disk" — Confirmed

- Files: `README.md:100`, `README.es.md:100`
- Same root cause as item 2; fix both in one edit.

### 31. `docs/category-names.md` names Carlos explicitly — Confirmed, intentional

- Files: `docs/category-names.md:5`, `docs/category-names.es.md:5`
- Current text: "As confirmed by Carlos, untouched preset names continue translating…"
- Evidence: the fact is true (category rename logic in `shared/categories.ts`), and the repository conventions allow naming the maintainer. No change; note that public docs naming a person may be undesirable.

### 32. `docs/dependency-security.md` contains machine-specific PIDs, times and SHAs — Confirmed, intentional

- Files: `docs/dependency-security.md:174-198`
- Evidence: the manual UAC record includes PID 9980 and local times. It is a verification record. No change, but a reader may take it as reproducible evidence when it is one session.

### 33. `docs/cyberbot-behavior.md` timing table matches the code — Confirmed correct

- Files: `docs/cyberbot-behavior.md:10-19`, `docs/cyberbot-behavior.es.md:10-19`
- Evidence: `cyberBotBehavior.ts:3-36` gives 15–20 s sleep, 45–60 s rest, ×3 multiplier, neutral 16.5–25.5 s, expressive 9.6–14.4 s. Table is accurate. Recorded to show the doc was checked, not skipped.

### 34. `docs/settings-search.md` and the wiki `Settings` page use the same drawer title — Confirmed correct

- Files: `docs/settings-search.md:5`, `../CyberLauncher.wiki/Settings.md:1-5`
- Current text: docs says the title is "simply Settings"; the wiki page opens with "Configuration lives in the Settings dialog (gear icon)".
- Evidence: `settings_title = "Settings"` in the catalog and `tab_*` labels are the six tab names. Both pages agree with the app.
- Recorded as checked and correct. No edit.

### 35. Wiki `FAQ.md:92` scheduler description is correct; no change — Confirmed correct

- Files: `../CyberLauncher.wiki/FAQ.md:92`, `../CyberLauncher.wiki/FAQ-es.md:92`
- Current text (EN): "queue a shortcut or console command with a minutes+seconds countdown (`SCHEDULE EXECUTION`)"
- Evidence: the scheduler form has `hud_clock_minutes` and `hud_clock_seconds` fields and the `SCHEDULE EXECUTION` button, so the sentence matches the app. Only the Power Hub dialog is minutes-only (item 11), and the FAQ does not confuse them.
- Recorded as checked and correct. No edit.

### 36. `docs/i18n-migration-plan.md` stage 6 records "all 272 tests" and other counts that will drift — Confirmed, historical

- Files: `docs/i18n-migration-plan.md:390-401`
- Evidence: the counts are dated evidence from 2026-12-04 and the suite has changed since (`package.json` now has more scripts). No change; keep as a snapshot.

---

## Category summary

| Category | Count | Items |
|---|---|---|
| Renamed, removed or moved features still documented | 8 | 1, 2, 6, 7, 8, 9, 12, 13 |
| Wrong behavior or requirement statements | 5 | 5, 10, 11, 15, 26 |
| Stale counts, paths and historical facts | 3 | 18, 19, 25 |
| Installation, build and release documentation | 3 | 4, 23, 24 |
| Bilingual parity and page structure | 2 | 20, 21 |
| Architecture and inventory accuracy | 1 | 22 |
| Ambiguous or inaccurate wording | 2 | 14, 30 |
| Verified correct or intentionally historical | 9 | 3, 17, 27, 28, 31, 32, 33, 34, 35 |
| Process notes, no edit | 2 | 16, 36 |
| Duplicate of another item | 1 | 29 (same as 6) |

**Total entries: 36.** Breakdown by action:

- **24 need a documentation edit:** 1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 18, 19, 20,
  21, 22, 23, 24, 25, 26, 30.
- **9 verified correct, no change:** 3, 17, 27, 28, 31, 32, 33, 34, 35.
- **2 process notes, no edit now:** 16 (release template is rewritten at tagging time) and 36 (dated
  stage-6 evidence).
- **1 duplicate:** 29 repeats item 6 and is fixed by the same search-and-replace.

By severity: **P0 has 17 entries** (14 edits, 2 verified correct, 1 process note); **P1 has 11 entries**
(9 edits, 2 verified correct); **P2 has 8 entries** (1 edit, 5 verified correct, 1 process note,
1 duplicate).

Two root causes account for three entries: 2 and 30 are the same "RAM, CPU and disk" phrase, and 8 and 30
both live in the same README features table. One edit per phrase closes both entries.

## What needs verification in the running app before editing

None of the edits above changes app code, but three need a quick look at the real window to choose the
correct replacement text, because the string exists but the surrounding behavior is visual:

- Item 8 (UI scale): confirm the Appearance tab shows only `CARD SIZE GRID SCALE` and no global zoom.
- Item 9 (sidebar hover): move the cursor onto the collapsed rail and confirm it does not expand.
- Item 10 (folder drops): drop a folder on the launcher and confirm whether a usable shortcut is created.

Everything else was decided from source and catalogs alone. I did not launch the app for this audit because
the task asked for documentation review only and no code changed.


## What I need from you

1. **Decide the folder-add behavior for README vs wiki** (item 10). The README promises folders by drag & drop and the wiki says they cannot be added that way. I recommend documenting the implementation (files and shortcuts by drag & drop, folders through the Add drawer or the indexer) and fixing the README; if you would rather implement folder drops, that is an app change and stays out of this audit.
2. **Confirm the Spanish Backup tab label** (items 6 and 29). The catalog says `RESPALDO Y DATOS`; several wiki pages say `COPIAS Y DATOS`. I need your call on which one is the intended UI string before normalizing the Spanish wiki, because touching the catalog would also touch code and this audit does not modify app code.
3. **Confirm whether `docs/i18n-migration-plan.md` and `docs/i18n-linguistic-review.md` are frozen snapshots** (items 18, 19, 36). If they are historical records I will add "at the time of this audit" instead of rewriting the counts and the review-host reference.
4. **Decide where the undocumented environment variables belong** (item 15): a section in the README or a new `docs/development-env.md`. I did not create the file because the task asked for the audit only.

Once you answer those four, I can apply the 24 editing items in one pass, keep EN/ES aligned, and commit per the repository rules.
