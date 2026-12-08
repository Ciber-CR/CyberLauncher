# CyberLauncher localization audit and migration plan

Audit date: 2026-12-03. Source snapshot: commit `7c65bc4`, with no local changes at the start of the audit.

The initial audit was a planning deliverable and changed no runtime files. The implementation records below track the subsequently authorized stages. The target is English, Spanish, German, French, Italian and Portuguese (Brazil), with English as the reference and fallback. See the final integrated audit for current verification limits; the initial measurements below describe the original snapshot.

Key counts, file counts and command results in this document are a snapshot at the moment of this audit. The catalogs have grown since; for the current number, count the entries in `shared/i18n/locales/*.json` or read `../SUITE-I18N.md`. Do not treat the figures below as the present state.

The migration is feasible without splitting the entire application component. Its size raises review and integration risk, but the concrete blockers are duplicated bilingual catalogs, two-language validation and storage assumptions, and missing localization checks. Keep unrelated component extraction outside this migration.

## Evidence and measurement limits

The audit read `../SUITE-I18N.md`, the local source, build configuration, workflows and existing tests. Reference implementations inspected were CyberPaste's language registry, runtime configuration and guard, and CyberViewer's guard and NSIS include. These sibling paths are implementation references, never runtime or CI dependencies.

An in-memory TypeScript compiler scan inspected `.ts`, `.tsx`, `.js` and `.jsx` under `src/`, `shared/` and `electron/`. It counted calls whose callee is the identifier `t`, literal JSX text, and literal values for `title`, `aria-label`, `placeholder` and `alt`. Catalog comparisons loaded `src/locales.ts` through `tsx` and compared keys, empty strings and sets of `{word}` placeholders.

| Measurement | Observed result | Meaning |
| --- | --- | --- |
| Physical lines in `src/App.tsx` | 14,827, including final empty split entry | Size is real; earlier nonblank-line counts understated it. |
| Catalog keys | 996 English, 996 Spanish | Identical key sets, no empty values. |
| Placeholder comparison | No differences | Simple `{word}` placeholder sets match; this does not prove grammatical correctness. |
| Literal `t` calls | 1,061 calls, 762 distinct keys | Every statically named key exists in English and Spanish. |
| Nonliteral `t` arguments | 30 call sites | Conditional arguments, variable keys and computed families need additional enumeration. |
| Literal JSX text candidates | 25 | Includes brands, shortcuts, units and entities; this is not a count of defects. |
| Literal accessibility/help attribute candidates | 7 | Includes brand names and key names; requires contextual review. |

These figures are a scoped baseline, not a complete string inventory. The scan does not follow arbitrary variables, member-call translators, returned backend errors, generated HTML, external release bodies or all template strings. The 234 catalog keys outside the static-key set must not be deleted as unused: phrase decks, direct indexing and computed keys consume additional entries.

## Surface inventory and risks

Line anchors refer to the audited snapshot and will move as implementation proceeds. Search by symbol as well as line number.

| Surface | Evidence | Required migration work | Risk |
| --- | --- | --- | --- |
| Main translation facade | `src/locales.ts`; `src/App.tsx:2250` | Preserve the `t(key, params)` call shape and existing keys; replace Spanish fallback with English. | Medium |
| Startup and reset | `src/App.tsx:126`, `:5432`; `electron/main.ts:1132` | Share normalization and system-language resolution; preserve valid saved choices. Current unsupported locales resolve to Spanish. | High |
| Settings and onboarding | `src/App.tsx:11397`; `src/components/OnboardingModal.tsx:135` | Derive options from the registry, catalog the language-change notification, remove bilingual option lists. | Medium |
| Restore and import | `src/App.tsx:4356`, `:5828`; `shared/backup.ts` | Replace two-code validation and prove old backups and new language settings round-trip. | High |
| Categories and starter apps | `shared/categories.ts:1`, `:51`, `:170`; `shared/defaultApps.ts:23`, `:148` | Generalize stock-name recognition across catalogs, retain old aliases, preserve custom names and app/category relationships. | High |
| Main UI literals | `src/App.tsx:5337`, `:6025`, `:11893`, `:13340` | Catalog icon/backup errors, appearance labels, indexing states and other bilingual branches. Never display raw enum states as prose. | Medium |
| Accessibility | `src/App.tsx:11115`; `src/CommandPalette.tsx:177`; `src/KeyBadge.tsx:25`, `:43` | Review `Preview`, `Clear query`, `Enter`, `Escape`; catalog meaningful accessible names. Explicitly document any brand/symbol exemptions. | Medium |
| Tray and recommendations | `electron/main.ts:1097`, `:1362`, `:1493`, `:1582`, `:2136` | Replace `TRAY_I18N` and `SUITE_SHORT_DESCS`; cover both native and HTML tray rendering and catalog descriptions independently of downloaded metadata. | High |
| Native dialogs and menus | `electron/main.ts:3998`, `:4207`, `:4229`, `:4247`, `:4273`, `:5020`, `:5147` | Catalog dialog titles, file filters and editable-menu labels; retain selection and shortcut behavior. | Medium |
| Backend errors | `electron/main.ts:440`, `:3819`, `:4789`, `:5043`, `:5337` | Trace each displayed `res.error`; localize app-authored summaries, retain actionable OS details and stable error codes. Console-only diagnostics are separate. | High |
| System alerts | `electron/system-alerts.ts:11`, `:54`, `:149`, `:239` | Replace two-language types and branches in disk/RAM notifications and their action labels. | High |
| Floating CyberBot | `shared/desktopCyberBot.ts:35`; `electron/desktop-cyberbot-window.ts:263`; `src/cyberbot-desktop.tsx:46` | Share language types, translation/interpolation and live language propagation across window IPC. Cover avatar context menu. | High |
| Toast surfaces | `src/cyberbot-toast.tsx`; `src/components/companion/desktop/toast-window.js`; toast payload producers in `electron/main.ts` | Trace payload labels, fallbacks and HTML language metadata, including scheduled launches and updates outside the main window. | High |
| Phrase selection | `src/components/companion/cyberBotPhrases.ts:145`; `cyberBotName.ts`; `useCyberBot.ts:427` | Enumerate phrase and named variants; replace binary grammatical assumptions with locale-aware plural rules. Preserve special zero wording where deliberate. | High |
| GitHub action labels | `src/useGitHubStar.ts:3`; `src/AboutModal.tsx:90`; `src/App.tsx:9867`; `electron/main.ts:1429` | Replace the Boolean Spanish API and separate bilingual label table with shared catalog keys. | Medium |
| Locale-sensitive display | `src/App.tsx:631`, `:662`, `:6155`, `:6269`, `:6311`, `:6336`; `src/UpdateNotice.tsx:57` | Resolve number/date/collation locales from registry metadata. Preserve intentional fixed 24-hour display where required. | Medium |
| Release notes | `src/releaseNotes.ts:7`; `src/UpdateNotice.tsx:15`; `.github/release-template.md` | Generalize UI types; preserve historical English/Spanish parsing and use English source notes when no translated release section exists. | Medium |
| Installer | `package.json` NSIS block; `electron/installer.nsh` | Derive installer language configuration from the same registry and verify the language selector. Current include only adds a welcome page. | High |
| Entry points and tooling | `vite.config.ts`; root HTML files; `src/cyberbot-review.tsx`; `.github/workflows/tests.yml`, `release.yml` | Bundle catalogs for all production entry points; explicitly inventory review-only UI; wire localization checks into PR and release builds. | Medium |

## Target design and compatibility contract

Use `shared/i18n/languages.json` as the proposed single language registry and `shared/i18n/locales/<code>.json` for catalogs. Keep `src/locales.ts` as a compatibility facade so the existing renderer imports and `TranslationKey` users continue working.

Renderer, Electron and Node guards must use the same shared pure modules, without importing React or Electron into the catalog loader.

Start the registry with the two shipped languages during preparation, then extend it atomically when four complete catalogs are ready. Use the suite reference's stored codes `en`, `es`, `de`, `fr`, `it`, `pt`; map Portuguese to `pt-BR` for formatting and HTML metadata.

Record `nativeName`, `htmlLang`, `intlLocale` and the installer mapping in registry metadata. Do not introduce a new user-visible automatic-language setting merely because a sibling app has one.

JSON imports can widen types to `string`. Do not duplicate a handwritten language union to hide that issue: use runtime validation at storage/IPC boundaries and an appropriately typed or generated registry adapter. Keep the key type derived from English and validate every catalog against it.

- Preserve saved `en` and `es`, `cyber_lang`, configuration fields, stable category IDs and starter shortcut IDs.
- Resolve a valid saved choice first, then the supported system locale, then English. Normalize regional and underscore forms consistently in renderer and main process; support Brazilian Portuguese aliases without losing its formatting locale.
- At startup, reconcile configuration and local storage through the existing load/save lifecycle. Do not let an initial default overwrite a saved setting before configuration is loaded.
- Preserve user-authored names, categories, paths, commands and terminal output. Translate application-owned labels and summaries; show raw OS diagnostics only as supporting detail.
- Recognize historical stock names and aliases as well as names from every shipped catalog. Do not replace the category storage schema with IDs as a prerequisite; that is a separate data migration.
- Retain the current palette and existing appearance controls. This task does not introduce a theme system, change shortcuts or replace shared text-field menus.
- Separate translated update controls from externally authored release notes. English fallback for an absent external section is allowed and must be documented; English copies are not completion of a shipped UI catalog.

For installer integration, move the effective build language list to an electron-builder configuration that reads the registry, or generate and strictly verify it from that registry. Do not retain a second hand-maintained code list in `package.json`. Keep artifact names, app identity, updater behavior and winget submission policy unchanged.

A language-dialog title must stay the literal `CyberLauncher`; custom dialog body text, if introduced, must exist for every installer language.

## Stage plan and acceptance gates

Each stage is a bounded task with one verified commit and immediate push under the repository rules. Reread current files before editing; the evidence anchors are not permission to overwrite concurrent work. Only expose six options when all production surfaces and translations are ready.

### Stage 1 Establish the shared localization foundation

Files: new `shared/i18n/` modules and two catalogs, `src/locales.ts`, a focused guard under `scripts/`, `package.json`, `.github/workflows/tests.yml` and `.github/workflows/release.yml`.

- Move the existing 996-key catalogs losslessly into JSON; keep the compatibility facade and interpolation behavior intact.
- Introduce the two-language registry, shared metadata/normalization helpers and catalog-loading strategy suitable for Vite renderer and main bundles.
- Add `npm run i18n:check` for registry/catalog validity, key parity, empty values, placeholder parity, nonempty source/key discovery and missing static references. Invoke it in PR tests and before release packaging.
- Add focused guard regression tests that deliberately remove a key, blank a value, break a placeholder, empty a catalog and remove all source matches. Each mutation must fail without modifying real catalogs.

Acceptance: lossless English/Spanish catalog comparison, existing callers compile, guard negative cases fail, lint/build/tests/smoke pass. This gate verifies the catalog contract; it does not yet certify that every UI string uses it.

### Stage 2 Remove bilingual assumptions from the renderer

Files: `src/App.tsx`, `src/AboutModal.tsx`, `src/CommandPalette.tsx`, `src/KeyBadge.tsx`, `src/useGitHubStar.ts`, `src/UpdateNotice.tsx`, `src/releaseNotes.ts`, affected components and both catalogs.

- Replace language-selected prose with keys, including appearance, indexing, backups, onboarding and notifications; derive both language selectors from registry data.
- Route formatting and collation through language metadata; update main-document language metadata on initial load and language changes.
- Extend the AST guard to JSX text, meaningful literal attributes, conditional/template strings in UI properties and reviewed table-driven labels. Use narrow documented exemptions for brands, shortcuts, symbols and units.
- Enumerate conditional keys and settings label maps. Follow phrase decks and category key families rather than deleting entries outside the simple static scan.

Acceptance: no unexplained renderer language-code branches for selecting prose; accessible names are localized; existing editable-menu behavior remains intact. Any staged scope boundary must be explicit, not an ignored production directory.

### Stage 3 Make stored data and language lifecycle safe

Files: `shared/categories.ts`, `shared/defaultApps.ts`, relevant `src/App.tsx` configuration/reset/import handlers, onboarding, backup tests and registry tests.

- Replace repeated two-code validators with shared resolution and boundary checks. Keep startup and factory-reset behavior consistent with main-process detection and English fallback.
- Generalize stock-name recognition and localization using all registered catalog names plus retained historical aliases; preserve custom names and relationships.
- Add fixtures for old Spanish/English configurations, custom renamed stock categories, unrelated custom categories, renamed starter apps, invalid settings and regional locale inputs.
- Prepare fixtures using each planned language before those languages are exposed. Verify export, restore, restart and repeated localization are stable, including favorite/taskbar IDs and category membership.

Acceptance: deterministic round-trip and idempotence tests pass; no user-authored name is translated or lost. Preserve existing backup format compatibility.

### Stage 4 Cover Electron and every auxiliary window

Files: `electron/main.ts`, `electron/system-alerts.ts`, `electron/desktop-cyberbot-window.ts`, `shared/desktopCyberBot.ts`, relevant preload/API declarations, desktop/toast renderers, phrase helpers and catalogs.

- Replace tray and suite-description tables, native-dialog strings, avatar menus, disk/RAM alerts and displayed app-authored IPC errors with the shared catalog.
- Use stable error codes and parameters for application messages where callers already distinguish errors. Extend the existing result contract only where needed; retain raw OS details without treating them as translatable UI copy.
- Propagate language changes to open auxiliary windows and refresh tray/menu/alert configuration. No stale Spanish or English labels after a live switch.
- Use `Intl.PluralRules` for grammatical categories and enumerate every reachable phrase/name/plural variant. Keep meaningful zero-specific messages separate from grammatical category selection.
- Decide and document the treatment of `cyberbot-review` controls explicitly. Production guards must cover production surfaces even when their HTML is generated inside TypeScript strings.

Acceptance: test payloads, dialog/menu templates and phrase families for all planned locales; keep existing tray lifecycle and alert thresholds unchanged. Extend `scripts/smoke.mjs` for changed startup/settings/tray flows with fast deterministic checks, without opening apps or firing destructive scheduled actions.

### Stage 5 Complete translations and activate all six languages

Files: registry and six catalogs, effective electron-builder configuration, installer include/guard if needed, locale-sensitive tests, existing README language sections.

- Finish English source wording after extraction, then translate all keys into German, French, Italian and Brazilian Portuguese. Include newly extracted backend, tray, starter-data and accessibility keys, not just the original 996.
- Extend the registry, loaders and installer configuration together. Derive NSIS settings from registry metadata; verify packaged catalog inclusion and language-selector behavior on Windows.
- Require every UI catalog to be complete, nonempty and placeholder-compatible. Review identical-to-English entries with explicit exceptions for product names and technical terms; do not equate identical strings automatically with either correctness or failure.
- Update README language coverage in English and Spanish, explicitly describing German/French/Italian/Portuguese wording as unverified by a native speaker until reviewed.

Acceptance: six complete production catalogs, effective installer languages match the registry, no hidden two-language runtime tables, and all automated gates pass. Changing six-language exposure while knowingly leaving production surfaces bilingual fails this gate.

### Stage 6 Verify the integrated migration and hand it off

Files: targeted regression tests, final documentation, and the suite status entry only after completion.

- Run the verification matrix below, record actual results and remaining limitations, and fix failures at their cause.
- Review README and available English/Spanish wiki content against language selection, fallback, installer and backup behavior. Keep structure aligned where localized pages change.
- Update `../SUITE-I18N.md` after the migration is genuinely complete, replacing the monolithic-file blocker with measured status and guard details. That sibling edit requires its own authorized workspace access and repository-scoped commit if applicable.
- Keep App component extraction, theme work, unrelated shortcut corrections and optional new localization dependencies outside this task.

Acceptance: implementation, verification and documentation agree; linguistic review limits are stated; each affected repository is committed and pushed separately. Do not mark the migration complete because a key-parity guard alone passes.

## Verification matrix

| Area | Required checks | Evidence to retain |
| --- | --- | --- |
| Catalog and guard | Registry/catalog parity, missing/empty/placeholder mutations, zero-input failure, static and computed key coverage, inline-UI checks | Per-locale counts, actual scanned source count, nonzero exits for negative fixtures |
| Locale resolution | Six languages; regional/underscore inputs; absent, invalid and saved settings; Portuguese formatting | Shared resolver unit tests and startup/reset assertions |
| Stored data | Legacy EN/ES configuration and backup; all six choices; renamed presets/apps; custom categories; repeat switches | Data fixture assertions, unchanged IDs/references/custom names |
| Main interface | Onboarding, settings, search, import, edit drawers, confirmations, HUD, backups, terminal chrome, update controls | Per-language visual review and live-switch checks |
| Secondary surfaces | Native/custom tray, recents, suite recommendations, floating CyberBot, toast alerts, scheduled launch notices, native dialogs | Payload/template assertions plus Windows review |
| Editing/accessibility | Right-click menu on edited text surfaces; disabled actions; shortcuts; accessible names; document language | Existing shared-menu tests plus targeted UI checks |
| Grammar and layout | Counts 0/1/2 and representative locale categories; interpolation; long German/French labels; narrow windows; appearance presets | No missing keys, exposed placeholders, clipped actions or inaccessible controls |
| Distribution | Production build includes auxiliary entries and catalogs; installed/portable loading; six installer choices and selector | Windows packaging/installer review without changing updater or artifact naming |

The standard automated suite for the completed migration is `npm run i18n:check`, `npm run installer:check`, `npm run lint`, `npm test`, `npm run build` and `node scripts/smoke.mjs`. Focused migration tests belong in the normal test entry point. Production packaging also runs `scripts/check-packaged-i18n.mjs` against the actual `app.asar`.

Future UI verification must follow the repository's single-instance, startup-cleanup and two-successful-launch rules. Run exactly `npm run dev` from the root, reuse the same review instance across languages, and leave the last verified instance visible on Carlos's normal profile.

Do not introduce substitute profiles to bypass access errors. On an isolated desktop, use automated checks and report the local command instead of launching invisible windows.

## Handoff rules for implementation agents

This plan is not authorization to start implementation. Once Carlos assigns a stage, read the current repository instructions and status first. Do not declare CyberLauncher blocked solely by the line count of `App.tsx`; report a concrete failing contract, access restriction or unresolved compatibility decision instead.

- Keep each edit within the assigned stage and preserve foreign changes. No repository-wide rewrite or bulk string replacement.
- Name the exact files changed, checks run, computed-key families covered and limitations remaining in the handoff.
- Do not add temporary English copies as completed translations, broad guard exclusions or skipped tests to obtain a passing result.
- Do not add a second text-field context-menu implementation, blanket tooltip migration or duplicated language list.
- Commit only verified, explicitly staged task files; never stage private control files or `artifacts/`. Fetch and compare upstream before the first commit/push, and stop on divergence rather than merging concurrent work automatically.
- Do not initiate parallel agents from this plan alone. If parallel work is separately authorized, give `src/App.tsx`, `electron/main.ts` and the catalogs one writer each; integrate catalog extraction before assigning translation work.

## Audit validation record

Catalog and AST measurements above were executed against the initial snapshot. Baseline `npm run lint`, `npm test` and `node scripts/smoke.mjs` completed successfully. The existing opt-in installed Store-app activation test was skipped because no target app was selected; the rest of that test group passed. No checks were disabled or changed.

The smoke result was `SMOKE PASS CyberLauncher (2 paths, 3 keywords)`, followed by the GitHub-star smoke success. These checks establish the starting baseline, not six-language readiness. No application launch, build, installer run or visual verification is claimed by this audit; documentation-only work requires no dev launch.

## Stage 1 implementation record

The shared foundation is implemented in `shared/i18n/languages.json`, `languages.ts`, `catalogs.ts` and `locales/en.json` / `locales/es.json`. `src/locales.ts` re-exports the existing API, with `TranslationKey` derived from English. A direct comparison against the pre-extraction committed module confirmed all 1,992 entries are unchanged.

`languages.ts` provides exact stored-code validation, regional-tag normalization, metadata lookup and saved/system/default resolution. These helpers are available for later stages; existing startup, reset and import handlers have not yet been rewired. The application still ships only English and Spanish, with its existing selection and interpolation behavior.

Run `npm run i18n:check` for registry and catalog validation, key parity, nonempty values, matching placeholders and static source references. The guard scans `src/`, `shared/` and `electron/`, fails on unreadable or empty inputs, and prints the suite failure summary with a nonzero exit on errors. Its initial result is 996 keys per catalog and 762 distinct static keys across 92 source files.

The 30 nonliteral translation calls are reported but not resolved. Inline UI text, generated HTML, remaining bilingual tables and installer-language synchronization remain later-stage work. Unreferenced catalog entries are retained because the static scan cannot establish that they are unused.

`npm run test:i18n` runs 27 tests, including isolated corruption fixtures and CLI exit/summary assertions, and is included in `npm test`. The PR test workflow runs `i18n:check`; the release workflow runs it and `test:i18n` before packaging. Runtime catalog bindings are checked against the registry by the test suite.

Stage 1 verification passed: `npm run i18n:check`, `npm run lint`, `npm test`, `npm run build` and `node scripts/smoke.mjs`. The opt-in installed Store-app activation test remained skipped without a selected target. Production bundling emitted a large-chunk warning but completed successfully. This internal extraction changes no UI behavior; no dev instance or installer was launched.

## Stage 2 implementation record

Renderer prose now uses catalog keys for appearance controls, indexing states, fallback notifications, icon previews, keyboard accessibility labels, GitHub-star states and the CyberBot review controls. Settings and onboarding derive their language options from the registry. There are 1,063 keys in each shipped catalog, with the original entries retained.

Dates, number formatting and collation use registry locale metadata; the clocks keep their fixed 24-hour presentation. The main document updates its language metadata on initial load and live language changes. Historical release-note parsing still recognizes Spanish sections in external content; this is a content-format compatibility rule, not bilingual UI wording.

The AST guard checks JSX text, accessible/help attributes, custom UI labels, conditional/template strings, lexical caption initializers and application message properties across all renderer source files.

It also checks conditional translation keys, direct catalog references, settings tables, key maps, phrase decks/named variants, and category/power families derived from source IDs. Its initial stage-two result is 981 referenced keys across 92 source files, including UI analysis in 68 renderer files.

`scripts/lib/i18n-renderer.mjs` contains the narrow neutral-text exceptions: suite brands, CMD/PowerShell/UWP, the x64 architecture marker, conventional shortcut chips, numeric units, the version prefix and CyberGems copyright text. Styles and scripts inside JSX are code rather than prose. Catalog matches never exempt untranslated literal text. Accessible brand labels are read through the catalog.

The guard still reports 35 nonliteral call sites. Reviewed finite tables and families are enumerated, but arbitrary runtime data flow and generated HTML remain outside the static proof. Startup/reset/import validators and stock-data migration remain stage 3; native tray/dialog/alert strings, backend errors and auxiliary-window payload lifecycle remain stage 4. No production source directory is excluded from renderer analysis.

Localization tests now include corruption fixtures for inline text, attributes, defaults, lexical captions, template messages, conditional keys, direct catalog access, phrase variants and finite families. Server rendering verifies translated key-badge accessible names and GitHub action labels in each shipped locale. The smoke command invokes the localization guard as well.

Local lint, localization validation, the full test suite, production build and smoke checks passed. The installed Store-app activation test remains opt-in and was skipped. Production bundling still reports a large chunk. No installer or release was generated.

Review startup exposed an IPv4/IPv6 localhost collision with an unrelated CRM server. The dev-only Electron startup hook now resolves the plugin's localhost URL to the IPv4 Vite listener while preserving its actual port and path. A regression test, included in both the normal tests and smoke, checks that resolution. The exact `npm run dev` command and the normal user profile are preserved; the unrelated server was left running.

The running window's accessibility tree confirmed the correct `http://127.0.0.1:3000/` renderer, Spanish settings and catalog-backed appearance text. Native screenshot capture failed with `window capture timed out`, and indexed clicks failed with `coordinate input geometry is unavailable`.

Visual layout inspection and live bilingual/menu interaction were therefore not completed; automated bilingual rendering and existing shared text-menu tests passed. The normal-profile development instance was left open.

## Stage 3 implementation record

`shared/i18n/workspace.ts` now provides common preference extraction, language resolution, stock-data normalization and browser-cache hydration. Startup, disk reload, explicit language changes, onboarding, reset, import, native save and backup restoration use those helpers. Native tray and startup-alert language detection use the same resolver while their wording remains stage 4 work.

Resolution prefers a valid disk/export choice, then a valid origin-cache choice, then a supported OS locale, then English. Exported preferences inside `settings` are accepted alongside flat native configuration. Root workspace arrays remain authoritative over nested preference fields. Explicit language switches keep nested and flat language values consistent.

Initial apps, categories, favorites and taskbar references are read as one coherent cache snapshot. Intentionally empty arrays no longer trigger factory seeds on restart. Cache writes wait for initial native hydration; read failures keep automatic saving disabled and show a catalog-backed error. Existing invalid root configuration is rejected instead of becoming a replacement default snapshot.

Category names and starter app names now come from the shipped catalogs. `legacy-stock-names.json` retains historical recognition data by category/app ID, without another language registry. Stock-name matching iterates the registry and preserves renamed items and edited destinations. Category matching gives exact custom ownership priority over stock aliases.

When a translated factory category would collide with an existing name, that category and its app references keep their original names. Other factory categories can still localize normally. Custom system-category names and orphan category labels are retained. Stable IDs, favorites/taskbar ordering, paths, usage data and icon metadata are not remapped to a new storage schema.

`tests/fixtures/workspace-legacy.json` contains flat Spanish and nested English backup fixtures. Eighteen workspace tests cover source/cache/OS precedence, invalid root payloads, regional codes, repeated switches, import/export/restart, immutable inputs, empty arrays, renamed categories/apps, alias collisions and historical names. They are included in both `npm test` and the smoke command; the localization group now has 67 tests.

The six planned OS/backup locales have input fixtures. English and Spanish resolve to shipped catalogs; German, French, Italian and Brazilian Portuguese currently resolve to English. These are compatibility tests for unsupported inputs, not six-language UI verification. Stage 5 must update those expectations when complete catalogs are registered.

The localization guard now derives starter-app key families from source IDs as well as category and power families. There are 1,075 keys per shipped catalog and 993 referenced keys across 93 source files. The existing 34 nonliteral-call and generated-HTML limitations still apply.

Stage 3 verification passed: lint, the full test suite, the production build, localization validation and smoke checks. The localization group passed 67 tests; the smoke's dev-server/workspace group passed 19. The existing opt-in Store-app activation test remained skipped, and bundling retained its large-chunk warning.

The exact `npm run dev` command reached the normal-profile window with the expected renderer URL and no configuration-load error. Comparing the persisted profile against the pre-launch projection confirmed all 78 apps, 12 categories, favorites and taskbar references were preserved. The development instance was left visible using the normal `%APPDATA%/CyberLauncher` profile.

Import, reset and repeated language-switch preservation were verified with isolated fixtures, not destructive actions on the maintainer's live profile. No new editable field or context-menu implementation was introduced. Native wording and auxiliary-window lifecycle remain stage 4; registering the four additional catalogs remains stage 5.

## Stage 4 implementation record

Native tray menus, suite descriptions, file/folder dialog captions and filters, avatar menus, disk/RAM alerts,
startup failure text and app-authored IPC errors now use the shared catalogs. The existing missing-target
result codes remain stable; their structured results also carry message keys and parameters. Raw OS, shell and
network diagnostics remain raw details.

`shared/i18n/translate.ts` interpolates plain text in one pass. `shared/i18n/native.ts` builds the localized
tray, pin-tip and toast snapshots. Browser-side tray scripts no longer contain language tables or code
whitelists. The pin tip acknowledges its localized layout before the native window is revealed; its close
action receives a localized accessible name.

Renderer catalog updates now refresh open floating CyberBot sessions without recreating their windows, update
the tray and pin tip, and update the alert language. Resolved transient speech/notice snapshots are retired on
a locale switch rather than replayed in the previous language. Active scheduled countdowns are republished
through their existing renderer delivery path with the new catalog. Alert thresholds, cooldowns and scheduled
actions remain unchanged.

`Intl.PluralRules` selects the count phrase's grammatical singular for the active registry locale. The
meaningful zero-specific message remains separate. Other counts use the existing plural phrase; the named
phrase variants remain catalog-backed and enumerated by the guard. Additional grammatical forms must be
reviewed when stage 5 registers new locales.

The `cyberbot-review` page remains a development-only design surface, absent from the production build inputs.
Its independent control-language selector uses the registry and English fallback; controls remain in the
catalogs and within renderer validation. The embedded preview continues to own its application language
independently.

The guard now scans native UI properties, dialog errors, filter names and DOM text assignments, plus literal
HTML text and accessible attributes in root/tray HTML and TypeScript/JavaScript-generated markup. It
recognizes the native translator's key arguments and scans public tray scripts. Code inside script/style
blocks, raw OS details and arbitrary runtime data flow are not treated as statically proven prose.

Fourteen native tests exercise planned-locale payloads, interpolation, count grammar, disk tiers, sustained
RAM samples, open-window refresh, browser-side tray/pin-tip updates, finite IPC label coverage and negative
literal-text fixtures. A CLI integration fixture checks that native references and public/generated HTML
participate in the same failing audit. Native tests run in both the normal localization group and smoke
without opening windows or executing scheduled actions.

The app still ships only English and Spanish, with 1,197 keys per catalog. All 1,075 prior entries were
compared against the preceding commit and retained unchanged. Inputs for the four future locales resolve
through the existing English fallback; those fixtures do not claim six-language UI coverage.

Stage 4 verification passed: lint, the full test suite, the production build, localization validation and
smoke. The localization group has 82 passing tests; smoke runs 33 dev-server/workspace/native tests. The
existing installed Store-app activation check remains opt-in and was skipped. Bundling retains the known
large-chunk warning.

The exact `npm run dev` command reached the normal-profile window at `http://127.0.0.1:3000/`. Its
accessibility tree confirmed Spanish UI and native-supplied monitor labels. A before/after comparison of the
persisted profile confirmed all 78 apps, 12 categories, custom names, paths and favorite/taskbar references
were preserved. The single development instance was left visible with `%APPDATA%/CyberLauncher`.

Native screenshot capture again failed with `window capture timed out`; indexed clicking failed with
`coordinate input geometry is unavailable`. The pin-tip accessibility tree was unavailable. Visual popup
inspection and a manual live locale switch therefore remain unverified; deterministic window/controller and
browser-script tests cover the locale propagation. No scheduled action, live backup restore or native health
alert was triggered for QA.

## Stage 5 implementation record

The registry and static loader now ship English, Spanish, German, French, Italian and Portuguese (Brazil).
Each catalog contains 1,198 nonempty entries with matching placeholders. The additional count phrase covers
the `many` grammatical category reached by millions in Spanish, French, Italian and Brazilian Portuguese.
The zero message remains separate, and the singular sentence is used only for exactly one launch.

The four new catalogs include renderer/accessibility copy, native dialogs, tray and pin-tip menus, health
alerts, IPC messages, starter names and all CyberBot phrase variants. Shared suite wording was reused where
the English text matched; remaining entries were translated in CyberLauncher context. German, French,
Italian and Portuguese wording remains unverified by native speakers, as stated in both README files.
Three legacy Spanish labels previously using English terms were localized as part of the equality review.

`identical-values.json` records exact per-locale keys, expected values and reasons for retained brand names,
technical terms, cognates, punctuation and URL examples. The localization guard rejects unapproved English
copies and stale exceptions. These decisions are a coverage review, not evidence of native-language review.

Packaging metadata moved from `package.json` into the automatically discovered `electron-builder.cjs`.
Electron-builder prefers a package `build` field over discovered configuration, so that field was removed
instead of keeping a second competing configuration. All non-language packaging settings were compared
against the previous commit and retained. Installer choices derive from the registry's locale metadata;
the assisted NSIS selector is enabled and offered on reinstalls. No installer code list is hardcoded.

`installer:check` loads electron-builder's effective configuration and actual NSIS language macro. It checks
locale mappings, Brazilian Portuguese, the selector and the reinstall setting. Negative fixtures cover
missing languages, a hidden selector, the wrong Portuguese region and uncataloged custom installer copy.
The packaged-catalog guard inspects both Electron and renderer JavaScript inside `app.asar`, resolving
literal and bundler-hoisted strings without executing application code. Partial or altered catalogs fail.

Both normal CI and release packaging run the installer guard. The Windows test job now builds NSIS without
publishing and checks the archived catalogs; release packaging performs the same archive check. Existing
backup fixtures now expect the new languages, and starter setup, native payloads, text menus and open-window
updates are exercised across the registry. The localization group has 95 passing tests.

Local lint, the full test suite, localization validation, installer validation, production build and smoke
passed. The existing installed Store-app activation test remained opt-in and was skipped. Smoke runs 38
fast dev-server/workspace/native tests. Production bundling retains the known large-chunk warning.

A local NSIS installer was generated under `release/i18n-stage5/` without publishing or changing the version.
The actual archive contains all six complete catalogs in both native and renderer bundles. The Windows
selector exposed Deutsch, English, Spanish, Français, Italiano and Português Brasileiro. Selecting Brazilian
Portuguese opened a Portuguese welcome page with localized navigation. The wizard was closed before any
installation step.

The exact `npm run dev` command then opened the normal profile. The persisted 78 apps, 12 categories,
custom names, paths and favorite/taskbar references matched the pre-launch projection. This verified instance used
`%APPDATA%/CyberLauncher`. Electron accessibility confirmed normal Spanish
startup. After dismissing the pin tip, Settings exposed all six language choices. Window capture still
timed out, and a manual six-language UI switch and full visual layout review are not claimed. Automated
rendering and state/payload tests cover the six locales.

Final review found a cached-caption edge case: monitor labels supplied by Electron retained the previous
locale while Settings stayed open. Settings now formats monitor captions from their ordinal/primary
metadata using the current renderer catalog. Native IDs and saved monitor selection are unchanged.

A late local installer regeneration exposed a Vite watcher failure: it tried to watch a locked executable
under `release/` and terminated the development process with `EBUSY`. Development watching now excludes
that packaging output. A real headless Vite watcher test verifies that source files remain watched while
installer files are excluded. The final installer and archived catalogs were successfully regenerated.
The app ends closed because the two successful review launches (installer preview and development window)
were already used. A further GUI startup was not attempted; the local command remains `npm run dev`.

## Stage 6 integrated audit and handoff

Audit date: 2026-12-04. This stage changes documentation and the local suite status only.
Carlos explicitly requested closure with verified evidence and outstanding work recorded, without claiming
a complete visual review of all six languages. The technical implementation and automated audit are
complete; the manual acceptance items below remain open. This is not a new release or linguistic approval.

### Verification results

| Area | Verified evidence | Remaining limit |
| --- | --- | --- |
| Catalogs and guard | Six catalogs, 1,198 keys each. The guard checks 1,116 referenced keys across 98 source files, including 68 renderer files. Negative fixtures reject missing, extra, empty, malformed and placeholder-incompatible values, invalid registries, empty scans and inline UI/accessibility literals. | These are coverage measurements, not a dead-key count or proof of translation quality. The 39 nonliteral calls remain visible for review; finite families are enumerated, arbitrary runtime data flow is not proven. |
| Locale lifecycle | Resolver tests cover the six locales, regional/underscore tags, invalid/absent/saved settings, cache precedence, startup/reset contracts and Brazilian formatting. | Live switching through every visible Windows surface is not manually verified. |
| Stored data | Fixtures cycle through the registry, export/import and restart legacy EN/ES workspaces. Custom and renamed app/category names, IDs, memberships, destinations, metadata and favorite/taskbar references survive. The stage 5 normal-profile projection retained 78 apps and 12 categories. | Fixture coverage and that profile comparison do not establish every external backup's compatibility. |
| Main interface | Onboarding is rendered for every registered language. Source guards cover UI copy and accessible attributes; catalog/facade and key-family tests pass. Stage 5 Windows accessibility exposed all six Settings options on the normal Spanish profile. | Per-language visual review of onboarding, settings, search, import, drawers, confirmations, HUDs, backups, terminal and updates is pending. |
| Secondary surfaces | Native payloads, translated alerts, generated markup, public tray/pin-tip updates and an already open floating session are tested across the registry. | Full Windows interaction and visual review of native/custom tray, recents, recommendations, CyberBot, toast/scheduled alerts and dialogs is pending. |
| Editing and accessibility | Shared text-menu tests cover editable input types, all seven commands' catalog labels, selection/read-only/clipboard/history disabled states. Accessible keyboard labels and document-language/template contracts are tested. | Physical right-click routing, focus, clipboard behavior and keyboard/screen-reader interaction on every surface and locale are not manually established. |
| Grammar and layout | Interpolation and plural tests cover 0/1/2, all reachable locale categories and representative large counts, including millions. Exact English-identical values require reviewed technical/brand/cognate exceptions. | German, French, Italian and Portuguese have no native reviewer. Narrow-window layouts, long labels, clipping, reachable actions and every appearance preset still need visual review in all six languages. |
| Distribution | Production build passes. The actual stage 5 NSIS archive again passes `check-packaged-i18n.mjs` for all six complete native and renderer catalogs. Effective installer configuration and generated NSIS mappings pass. Stage 5 Windows review observed six selector choices and a Brazilian Portuguese welcome page, then canceled setup. | No installation was completed. Installed/portable distribution startup, full wizard flows in every language and reinstalls remain unverified manually. A valid configuration does not prove those interactions. |

All commands below returned exit code 0 in the integrated audit:

- `npm run i18n:check`: catalog, source-key, renderer/native/generated HTML and identical-value validation.
- `npm run installer:check`: the effective configuration, registry mappings and NSIS selector contracts.
- `npm run lint`: TypeScript compilation checks.
- `npm test`: 272 tests, 271 passed, zero failed, one skipped. The skipped test is the existing opt-in
  activation of a selected installed Microsoft Store app, not a localization test. All 95 localization
  tests and five onboarding/text-menu tests passed.
- `npm run build`: all configured production entries built. The existing large-chunk warning remains.
- `node scripts/smoke.mjs`: source/domain checks, GitHub action smoke, localization/installer guards and
  38 dev-server/workspace/native tests passed.
- `node scripts/check-packaged-i18n.mjs release/i18n-stage5/win-unpacked/resources/app.asar`:
  all six complete native and renderer catalogs matched their current source catalogs.

Command output was retained in the system temporary directory under `cyberlauncher-stage6-*.log`.
These local diagnostic files are not repository deliverables. The archived package comes from stage 5;
stage 6 did not rebuild an installer, install an application or publish assets.

The previously completed [Windows and Ubuntu CI run](https://github.com/CyberGems/CyberLauncher/actions/runs/47299280951)
passed for the stage 5 watcher fix, including Windows NSIS packaging and archived-catalog validation.
The fresh local command results above are separate evidence for this documentation audit.

### Documentation and suite status

README and its Spanish counterpart now describe backup/name preservation and explicitly state the visual
verification limit alongside the existing native-review disclaimer. The wiki's language guide, Settings,
Customization, FAQ, Home, Installation and Backup pages were updated in both languages. The review corrected
the obsolete two-language list, old inline-catalog contribution instructions, restart advice and release-note
fallback wording. English/Spanish heading levels and list counts match for each edited wiki pair.
Edited wiki prose was checked for lines over 450 characters and pinned release versions.

The local `../SUITE-I18N.md` CyberLauncher row now records six implemented languages, the shared registry,
the measured catalog count and the three CI/package guards. It explicitly retains visual, native-review and
installed/portable startup limitations. Other app rows were preserved. `C:/CyberGems` is not a Git repository,
so this shared local status file has no commit or push destination; app and wiki changes are versioned
separately in their own repositories.

### Outstanding acceptance work

1. Complete the remaining manual six-language Windows matrix. Stages 7 and 8 cover onboarding, Settings,
   live switching, narrow-window layout, appearance presets, text-field menus, focus movement, native
   windows, backups, terminal and update status. Accessible names for icon-only controls were fixed later the
   same day. A surface-by-surface review of drawers, confirmations and HUDs still needs work.
2. Review German, French, Italian and Portuguese (Brazil) with native speakers. Automated structural checks
   and exact-value exceptions do not constitute linguistic approval.
3. Validate installation/reinstallation and installed/portable startup using real distribution artifacts,
   without changing updater behavior, artifact names or the normal user profile to hide access failures.

No GUI was launched for this documentation stage. The app remained closed; its last reviewed profile was
`%APPDATA%/CyberLauncher`, and the exact command for a future authorized UI review is `npm run dev`.
The prior capture timeout remained a limit on visual evidence, not a passing screenshot check. Stage 7
below supersedes this statement for layout evidence only.

## Stage 7 six-language layout audit

Audit date: 2026-12-07. This stage verifies visual layout. It does not approve translation quality,
native-window interaction or installed distributions.

A registry-driven Playwright/Electron audit launched the app with its own Electron binary and a temporary
profile for each code in `shared/i18n/languages.json`. This desktop required `--no-sandbox --disable-gpu`
because its GPU process crashed. The audit script and all 42 screenshots stay in the gitignored
`scratch/visual-audit/` directory; they are evidence, not documentation assets.

### Verified evidence

- All six locales completed onboarding with their native-name option selected. The launcher and Settings
  General then rendered in the chosen language.
- From each locale, all six language buttons switched the interface: 36 switches, with 36 matches between
  `document.documentElement.lang` and the registry `htmlLang`. Inspected headings showed no raw catalog keys.
- At a 762 by 642 CSS-pixel window, the six language buttons and the six Settings tabs stayed inside the
  viewport. The last language button measured x=651 with width=100, fully reachable.
- The image, gradient and solid appearance presets were exercised in every locale at that narrow size.
  No horizontal document overflow appeared in any of the 42 captured views.
- The only element extending past the viewport was a decorative blurred glow in the gradient and solid
  presets. It is pointer-events-none and caused no visible clipping.
- Truncated card and sidebar labels use ellipsis in all locales. Full-value tooltips were not verified on
  every truncated label.
- German, French and Portuguese narrow captures were inspected directly. No overlapping controls, cut-off
  buttons or unreadable labels were found, and the audit reported zero script or application errors.

### Limits

This is an automated layout and DOM audit plus direct inspection of a subset of screenshots. It is not
native-speaker approval or full manual interaction. It did not exercise editable context menus, focus and
screen-reader paths, secondary native windows, drawers, confirmations, HUDs, backups, terminal, updates or
installed/portable startup. `WMIC.exe` is blocked by this desktop's security policy, so system-information
cards showed "Data unavailable" during capture. Stage 7 launched and closed each instance; no development
process remains open.

## Stage 8 native queue and secondary surfaces

Audit date: 2026-12-08. This stage opened the native reviewer queue and exercised secondary surfaces. It
does not approve translations. The accessibility finding below was fixed later the same day and is recorded
in "Finding resolved".

The four target catalogs now have current key counts and SHA-256 hashes in both
`docs/i18n-linguistic-review.md` and its Spanish counterpart. The queue keeps its 24 concerns, with open P1
items listed per locale and every reviewer still unassigned. DE-01, FR-01, IT-01 and PT-01 are marked as
technically addressed and IT-02 as provisional; none of them is a native approval.

A registry-driven Playwright/Electron audit then ran one temporary profile per locale. Its 58 screenshots
and result file stay in the gitignored `scratch/secondary-audit/` directory. German and Portuguese lost
one transient toast screenshot each because the window auto-dismissed; all functional checks still passed.

### Verified evidence

- The styled text-field menu showed all seven commands in every locale. Labels came from the catalog,
  Select All worked on a filled field, Escape closed the menu, and the menu stayed inside the window.
- Focus moved from the Settings search field to the General tab. The accessibility tree exposed named
  buttons, but also blank button entries recorded below.
- Manual backup ran in every locale and produced feedback and a backup entry in the temporary profile.
- The terminal opened, accepted an echo command and closed again. The tray pin tip rendered its instruction,
  keyboard hint and close control. A forced desktop toast rendered catalog text and a dismiss control.
- The update status API returned null, meaning no pending update in these temporary profiles. Download and
  installation were not exercised.

### Finding

Sixteen visible icon-only buttons had no accessible name in the DOM and appeared as blank `- button`
entries in the accessibility snapshot. This affects keyboard and screen-reader use. The labels need catalog
keys in all six locales, so the fix belongs in a separate task rather than an untranslated patch here.

### Finding resolved

The shared Tooltip now promotes its catalog-backed label into `aria-label` for icon-only buttons and
`role="button"` controls that have no name of their own. Shortcut chips are excluded. Four new hotspot-corner
keys were added to all six catalogs for the settings toggles that have no tooltip. `tests/accessible-names.test.ts`
pins the behavior and is wired into `npm test` and smoke checks.

A fresh build and a new six-locale audit reported zero unnamed controls and zero blank button entries in the
accessibility snapshots. Two transient native-window captures failed because the toast auto-dismissed; all
functional checks passed. The full test suite, localization and installer guards, documentation guard, build
and smoke checks passed after the change.

### Limits

No native speaker reviewed any locale. The toast required `botUnavailable: true` because launch commentary
is intentionally suppressed while the launcher is visible. Drawers, confirmations, HUDs, installed/portable
startup and code-signing flows were not exercised. `WMIC.exe` remained blocked by the desktop policy. Stage 8
launched and closed each temporary instance; no process from this checkout remains open.
