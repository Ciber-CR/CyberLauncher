[Español](dependency-security.es.md)

# Dependency security maintenance

The December 2026 remediation started with 14 npm audit package records: one critical, six high,
six moderate and one low. These are affected-package records, including inherited advisories,
not a count of independent vulnerabilities. The corrected lockfile reports zero known vulnerabilities.

## Corrections

- Updated `cross-spawn` first, removing both Windows batch argument injection advisories.
- Refreshed compatible releases of Babel, `js-yaml`, `nanoid`, `postcss`, `source-map-js` and `undici`, including their required transitive dependencies.
- Replaced vulnerable `minimatch` branches with the patched major through a range-limited npm override. Older unaffected branches used by other consumers remain unchanged.
- Replaced `tar` through a local compatibility package backed by the patched official `tar-core` npm alias. Build tooling requires Node 22.12 or newer after the ASAR follow-up, matching CI; the installed app uses Electron's embedded runtime.
- Kept `electron-builder` and Electron unchanged. Updating the underlying packages also clears inherited records on the builder, its library, Universal, DMG and Squirrel dependencies.

The overrides are temporary compatibility decisions. Reassess them when upstream consumers accept
the patched majors, then remove them only after a fresh install, audit and packaging checks pass.
Do not use `npm audit fix --force` as a substitute: its proposed builder downgrade is outside this repair.

`packages/tar-node-streams` adapts the Node streams still required by node-gyp and the builder to tar's
web streams. File APIs are forwarded; stream extraction waits for archive completion before signaling
finish and propagates errors and cancellation. Archive parsing, path safety, filters and warnings remain
in upstream tar. This avoids modifying installed packages or bypassing native compilation on Linux.

At archive EOF, the adapter keeps the download iterator open and drains remaining padding. This lets
node-gyp's upstream checksum see the complete response instead of aborting a valid download when the
parser finishes early. A regression reproduces the original AbortError with delayed trailing bytes;
source failures and extraction errors still propagate.

## Deprecated packaging dependencies

The deprecation follow-up moves the ASAR consumers in builder, Universal and Squirrel to maintained
ASAR through a package override. The unqualified package key keeps npm 10 in CI and npm 11 locally
on the same locked ASAR release. Its maintained glob dependency replaces the old ASAR branch of glob
and inflight. The build requirement is now Node 22.12 or newer because ASAR is ESM-only; the regression
loads the actual CommonJS consumers and exercises archive creation, hidden/Unicode files, unpacking,
builder validation and Universal integrity metadata.

The packaging regressions run with native Node in both the full suite and smoke, matching the real
packager. TypeScript tests keep their TSX loader separately: applying it to the packaging checks changes
ASAR's ESM namespace interoperability in the CommonJS Universal consumer.

The Squirrel follow-up replaces `temp` with `packages/squirrel-temp`, a private Node-only compatibility
package. It implements the exact `track()` and callback `mkdir(prefix, callback)` surface consumed by
electron-winstaller, plus explicit cleanup methods for verification. It is not a general replacement for
the other file/stream APIs of node-temp. The old rimraf, glob and inflight chain is removed from the lockfile.

Directories are created exclusively under the canonical OS temporary parent. Prefixes cannot contain
path components; cleanup accepts only privately recorded directories, removes links without following
their targets, retries transient filesystem failures and retains failed entries for retry. Normal and
exception exits run synchronous cleanup; cleanup errors are reported and fail an otherwise successful process.
Forced termination or a machine crash cannot run Node exit hooks.
Containment checks in the test harness and review script use native canonical paths, including Windows
8.3 names and directory aliases, matching the asynchronous native resolution used by the adapter.

`tests/squirrel-temp.test.mjs` exercises the real Squirrel helper in isolated child processes, including
concurrent creation, nonempty trees, tracking, creation failures, links, failed cleanup/retry and process exit.
Windows CI also runs `scripts/check-squirrel-packaging.mjs`: it builds a real Squirrel review installer,
NuGet package and RELEASES from the prepackaged app, then checks temporary cleanup and an untouched control
directory. Its configuration and temp parent are private to that check; the shipped targets remain NSIS and portable.

The unsigned local Squirrel review on Node 24 also emitted DEP0187 from the SDK's sign-tool reset
(`fs.existsSync` with an unset backup path). The installer and cleanup completed successfully; this
separate SDK warning is retained in the build log rather than suppressed.

## Maintained proxy and updater equality

The builder's Electron downloader now uses maintained `global-agent` through an override, removing
the deprecated `boolean` dependency and its old logger chain. The real downloader regression verifies
boolean parsing, HTTP proxy routing, `NO_PROXY` bypass, HTTPS CONNECT, certificate rejection, an
explicit test CA and rejection of an incorrect artifact checksum. Tests use local servers and fixtures.

The updater's deprecated `lodash.isequal` entry resolves to `packages/updater-is-equal`, a private
CommonJS compatibility package that exports the maintained `lodash/isEqual` function. Keeping Lodash's
deep equality preserves cache semantics, including object key order, null-prototype objects and signed
zero. Aliasing the entry to the callable Lodash root or using strict native equality would change behavior.

The regression exercises the real `DownloadedUpdateHelper`: equal metadata reuses the cache; changed
versions, notes, URLs, sizes and checksums miss it. Restarted caches validate the actual SHA-512 payload;
corrupt payloads, invalid JSON and directory traversal metadata are rejected without touching a control file.
These tests do not change the upstream same-session behavior, which checks metadata and file existence.

Windows CI runs `scripts/check-updater-packaging.mjs` against the final app archive. It extracts the
packaged JavaScript dependencies into an isolated temporary directory and repeats the cache contract
without resolving modules from the checkout. This checks production inclusion and CommonJS compatibility.

These checks do not install an update, exercise a published update end to end, verify Authenticode,
or cover every corporate proxy authentication and TLS interception policy. No release is published by
the review builds.

## Atomic configuration persistence

The earlier development review recorded a transient `EPERM` while replacing configuration during hot
reload. A Windows reproduction with 100 overlapping writes to a watched temporary file produced 26
`EPERM` failures and left revision 89 instead of the final requested revision 99. The exact OS handle
responsible for the original incident was not identified; overlapping unordered replacements are reproduced.

`shared/atomicFile.ts` now serializes the complete transaction per destination, including bounded retries
for `EPERM`, `EACCES` and `EBUSY`. It writes an exclusive temporary file beside the destination and only
replaces the destination after writing completes. It never deletes the existing configuration to bypass
a sharing violation. Exhausted retries and other errors reject the save and retain the previous file.

`electron/config-persistence.ts` routes renderer saves, native preferences, backup timestamps, restores
and migration through the same queue. Native patches read the latest committed state inside their turn;
renderer snapshots preserve omitted fields and native-owned tray-tip/backup timestamps. Explicit empty
arrays still remove items, while explicit restores replace the snapshot. Invalid existing JSON blocks
autosave rather than overwriting potentially recoverable data; a valid explicit restore can replace it.

The watcher observes the parent directory and filters configuration events, so replacement does not
invalidate its file identity. Pending writes plus a quiet period suppress self-generated reloads; an
earlier save cannot unmute the watcher while later work remains queued. Reads also wait their queue turn.

`tests/config-persistence.test.ts` covers real watched-file concurrency, transient and permanent failures,
partial writes, queue recovery, native patches, omitted/custom data, malformed JSON, restores and watcher
suppression. The original 100-write reproduction now has zero failures and ends at revision 99. Tests
reopen the file and compare complete snapshots. This does not guarantee unacknowledged writes survive
forced termination, power loss, disk failure or an unrelated process overwriting the file.

## UWP icon discovery

The startup icon errors were reproduced with the old extractor: an uninstalled package exited with
status 1 and empty stdout/stderr. Google, Arc and Copilot were the three uncached misses observed at
startup. Unigram is also uninstalled but retains a cached icon. Read-only checks of the twelve stored
UWP shortcuts found assets for the other eight; no packages or shortcuts were removed or activated.

`electron/uwp-icon.ts` returns structured negative results for absent packages, application IDs, visual
elements and assets. Genuine Appx query failures, invalid XML, unreadable assets and timeouts still
report diagnostics and allow the Shell fallback. A complete miss retains the existing shortcut and
artwork rather than reporting a successful extraction or clearing data.

The helper invokes Windows PowerShell explicitly and asynchronously, with JSON input rather than
interpolating AUMIDs into PowerShell or XPath. XML external entities are disabled. Manifest assets stay
package-relative, and resource selection supports VisualElements namespaces and qualified icon variants.
See Microsoft's [VisualElements attributes](https://learn.microsoft.com/uwp/schemas/appxpackage/uapmanifestschema/element-uap-visualelements)
and [uap3 namespace](https://learn.microsoft.com/ms-my/uwp/schemas/appxpackage/uapmanifestschema/element-uap3-visualelements-manual).

Manifest queries no longer create temporary scripts. The single-item Shell fallback owns a temporary
output directory and removes it in `finally`, including on misses or execution failures. Existing old
temporary files are not swept. Startup and manual refresh share `src/iconRefresh.ts`, which only applies
nonempty icon paths to existing IDs and preserves every other shortcut field.

`tests/uwp-icon.test.ts` exercises the real PowerShell/XML/resource-selection code against controlled
package fixtures, actual missing-package lookup on Windows, diagnostic failures, timeouts, hostile
AUMID data, fallback, and persistence/reopen of custom shortcut data. Windows-only cases are explicitly
skipped on Linux. These checks do not establish visual quality in every DPI mode or reinstall missing apps.

## Hotspot helper startup and UAC protection

The startup log recorded a cursor timeout followed by recovery roughly five seconds later. The helper
client used the same 300 ms response deadline for process startup and warm reads. A controlled native
fixture that waits 650 ms before serving requests reproduced the failure before this correction.

`electron/windows-hotspot-cursor.ts` now allows up to two seconds for the first valid response while
retaining the 300 ms warm-read deadline. This is a transport allowance: samples older than 250 ms are
discarded, including a slow first response. A healthy process stays available for the next fresh request.
The main process also retains its existing 250 ms freshness check.

Actual failures settle the pending read to null and retry with exponential backoff from 500 ms to a
five-second cap. Retries wait for the retiring process to close. Valid replies, including `unavailable`,
reset failure backoff; secure-desktop unavailability does not restart a healthy helper. Stop, pipe errors,
invalid samples and process exit cancel pending timers, and replies from old connections are ignored.

The native desktop checks and helper binary, `electron/main.ts` window/elevation guards and
`electron/hotspot-gesture.ts` were preserved byte for byte. No consent-process polling, cursor fallback,
desktop switching or window activation bypass was added. Unknown samples still require a verified exit
and re-entry before a corner can activate, preserving the contract of the earlier UAC repair.

The 13 added transport regressions cover slow native startup, freshness, hangs, retry limits, teardown,
late replies, invalid data and secure-desktop protocol simulations alongside the existing gesture and
native-helper tests. These simulations do not constitute an interactive UAC prompt review. The later
manual cancellation and corner re-entry check is recorded below; it does not establish every UAC scenario.

### Manual UAC cancellation and hotspot recovery (2026-12-05)

Carlos repeated the manual test after restarting Windows, using `npm run dev` with the normal
`%APPDATA%\CyberLauncher` profile. The reviewed session started at 15:56:57, main PID 9980.
Evidence comes from that session in `display-diagnostics.log` and Carlos's report.
All times below are Costa Rica time (UTC-6).

- At 16:25:37, `hotspot-cursor-unavailable` recorded the launcher as hidden. At 16:25:49,
  `hotspot-cursor-available` still recorded it as hidden. No window show, restore or hotspot toggle
  occurred during that interval or immediately after cursor availability returned.
- At 16:26:34, the top-left corner of the primary monitor triggered one opening. The window remained
  visible at 16:26:42 after losing focus. This corroborates recovery after the reported exit and re-entry;
  the logs do not record the complete cursor trajectory.
- No helper errors or restarts were observed during the UAC test. The existing native helper remained
  running. SHA-256 comparisons confirmed that the native source/binary, main-process guards, gesture
  handling and cursor transport files were unchanged from the pre-test baseline.

The possible initial failure on the primary monitor remains **unconfirmed**. At 16:24:22, its top-left
corner did register a toggle, but with `opening: false`: the window was already visible and was hidden.
The secondary monitor opened it at 16:24:39, and the primary monitor registered subsequent openings.
This can explain the initial impression, but does not prove that an earlier attempt was handled:
the logs record accepted activations, not every cursor movement or rejected attempt.

This verifies the observed UAC cancellation and recovery case, not all elevation or multi-monitor
scenarios. No fix, binary or configuration changes were made for this review.

## Verification

`npm ci` must reproduce the lockfile. `npm audit` runs in the Windows and Linux test jobs without
severity exclusions or omitted dependency groups. Registry failures fail the check rather than count as a clean audit.

`npm run test:dependencies` exercises the builder's actual file matcher, builder/node-gyp archive
extraction through files and streams, extraction errors/cancellation, updater YAML parsing and literal Windows batch arguments. The batch case runs on Windows;
Linux skips that platform-specific test. These regressions also run in the full suite and smoke.

Run typecheck, localization and installer guards, the full tests, build and smoke after dependency changes.
The Windows CI job additionally builds the NSIS installer and checks localization in its packaged archive.
A zero audit result covers the advisories known to the registry at that time, not every possible security issue.

One local Node 24 run failed in test-runner IPC deserialization while packaging ran concurrently.
The isolated installer tests and the subsequent full suite passed. This is consistent with
[the upstream Node runner issue](https://github.com/nodejs/node/issues/64061), rather than an installer
assertion failure; no assertions were removed. The separate ASAR/TSX interop failure was corrected by
running the packaging checks in their native Node context, as described above.

## Remediation verification record

- The hotspot transport follow-up passed 19 hotspot tests (13 new), all 378 enabled suite tests and 243 smoke tests on Windows.
  One existing opt-in Store activation case remained skipped. Typecheck, localization/installer guards and production build passed.
  One observed normal-profile development startup had no helper timeout and retained one native helper; the workspace and hotspot preference digest matched before/after. The four UAC guard source/binary files listed above retained their original SHA-256 digests.
  Computer Use was disconnected during the initial review (`Transport closed`, including reset).
  The later manual UAC cancellation and hotspot recovery check is documented above; it does not replace a broader visual review.
- The UWP icon follow-up passed its 13 new regressions, all 356 enabled suite tests and 215 smoke tests on Windows.
  One existing opt-in Store activation test remained skipped. Typecheck and localization/installer guards passed; live read-only lookup found assets for eight stored UWP shortcuts and identified four absent packages.
  Production build passed. Development startup recorded the three expected package misses without the earlier extraction errors; the before/after digest of all 78 shortcuts' non-icon fields, categories, favorites, taskbar pins and language matched, and all twelve stored UWP icon paths also matched. No Shell fallback output directories remained.
  Visual inspection was blocked by Computer Use reporting `Transport closed`, including on reset. The normal-profile development instance remained running in the tray; this is not a completed visual review.
- The configuration persistence follow-up passed all 343 enabled tests, with one existing opt-in Store activation test skipped.
  Its 11 new persistence regressions also passed in smoke; the complete smoke run passed 202 tests. Typecheck, localization/installer guards and production build passed.
  Development startup and a renderer reload saved without configuration errors in the observed log. The normal profile's 78 apps, categories, favorites, taskbar pins and language retained the same before/after digest.
  Separate UWP icon extraction commands still failed during that review; their diagnosis and missing shortcut destinations are outside this persistence repair.
- The proxy/equality follow-up passed a clean install with no deprecated lockfile entries and zero audit vulnerabilities.
  All 332 enabled tests passed, with one existing opt-in Store activation test skipped; smoke, typecheck, catalog/installer guards and build passed.
  NSIS and Squirrel review builds succeeded, and the isolated packaged updater cache contract passed. The independent unsigned Squirrel DEP0187 warning remains documented above.
- Clean installation and full audit passed with zero known vulnerabilities. Typecheck, localization and installer guards, build and smoke passed; the full suite also passed, with the existing opt-in Store activation case skipped.
- The local unsigned NSIS review installer built successfully. Its native and renderer catalogs passed packaged checks for every shipped language; no release was published.
- The development app started in the normal profile with one main instance. Language, app names and paths, categories, favorites and taskbar pins matched the prelaunch snapshot.
