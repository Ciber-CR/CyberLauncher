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

The development review used `npm run dev` and the normal `%APPDATA%/CyberLauncher` profile, with one
main instance. A before/after digest of apps, categories, favorites, taskbar pins and language matched.
One atomic configuration rename logged a transient `EPERM` during hot reload, followed by successful
saves. Its cause has not been diagnosed in this dependency repair; it remains a separate follow-up.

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

- The proxy/equality follow-up passed a clean install with no deprecated lockfile entries and zero audit vulnerabilities.
  All 332 enabled tests passed, with one existing opt-in Store activation test skipped; smoke, typecheck, catalog/installer guards and build passed.
  NSIS and Squirrel review builds succeeded, and the isolated packaged updater cache contract passed. The independent unsigned Squirrel DEP0187 warning remains documented above.
- Clean installation and full audit passed with zero known vulnerabilities. Typecheck, localization and installer guards, build and smoke passed; the full suite also passed, with the existing opt-in Store activation case skipped.
- The local unsigned NSIS review installer built successfully. Its native and renderer catalogs passed packaged checks for every shipped language; no release was published.
- The development app started in the normal profile with one main instance. Language, app names and paths, categories, favorites and taskbar pins matched the prelaunch snapshot.
