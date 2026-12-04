[Español](dependency-security.es.md)

# Dependency security maintenance

The December 2026 remediation started with 14 npm audit package records: one critical, six high,
six moderate and one low. These are affected-package records, including inherited advisories,
not a count of independent vulnerabilities. The corrected lockfile reports zero known vulnerabilities.

## Corrections

- Updated `cross-spawn` first, removing both Windows batch argument injection advisories.
- Refreshed compatible releases of Babel, `js-yaml`, `nanoid`, `postcss`, `source-map-js` and `undici`, including their required transitive dependencies.
- Replaced vulnerable `minimatch` branches with the patched major through a range-limited npm override. Older unaffected branches used by other consumers remain unchanged.
- Replaced `tar` through a local compatibility package backed by the patched official `tar-core` npm alias. Build tooling now requires Node 22 or newer, matching CI; the installed app uses Electron's embedded runtime.
- Kept `electron-builder` and Electron unchanged. Updating the underlying packages also clears inherited records on the builder, its library, Universal, DMG and Squirrel dependencies.

The overrides are temporary compatibility decisions. Reassess them when upstream consumers accept
the patched majors, then remove them only after a fresh install, audit and packaging checks pass.
Do not use `npm audit fix --force` as a substitute: its proposed builder downgrade is outside this repair.

`packages/tar-node-streams` adapts the Node streams still required by node-gyp and the builder to tar's
web streams. File APIs are forwarded; stream extraction waits for archive completion before signaling
finish and propagates errors and cancellation. Archive parsing, path safety, filters and warnings remain
in upstream tar. This avoids modifying installed packages or bypassing native compilation on Linux.

## Verification

`npm ci` must reproduce the lockfile. `npm audit` runs in the Windows and Linux test jobs without
severity exclusions or omitted dependency groups. Registry failures fail the check rather than count as a clean audit.

`npm run test:dependencies` exercises the builder's actual file matcher, builder/node-gyp archive
extraction through files and streams, extraction errors/cancellation, updater YAML parsing and literal Windows batch arguments. The batch case runs on Windows;
Linux skips that platform-specific test. These regressions also run in the full suite and smoke.

Run typecheck, localization and installer guards, the full tests, build and smoke after dependency changes.
The Windows CI job additionally builds the NSIS installer and checks localization in its packaged archive.
A zero audit result covers the advisories known to the registry at that time, not every possible security issue.

## Remediation verification record

- Clean installation and full audit passed with zero known vulnerabilities. Typecheck, localization and installer guards, build and smoke passed; the full suite also passed, with the existing opt-in Store activation case skipped.
- The local unsigned NSIS review installer built successfully. Its native and renderer catalogs passed packaged checks for every shipped language; no release was published.
- The development app started in the normal profile with one main instance. Language, app names and paths, categories, favorites and taskbar pins matched the prelaunch snapshot.
