# Development environment variables and flags

CyberLauncher reads a small set of environment variables and one command-line flag. None of them is
required to install or run the app; they exist for development, automated captures and portable builds.

Export them in the shell that starts the app. On Windows PowerShell:

```powershell
$env:CYBERLAUNCHER_USER_DATA_DIR = "C:\tmp\cyberlauncher-shots"
npm run dev
```

In Git Bash or another POSIX shell:

```bash
CYBERLAUNCHER_USER_DATA_DIR=/c/tmp/cyberlauncher-shots npm run dev
```

## Variables read by the app

| Variable | Read in | Purpose | When to set it |
|---|---|---|---|
| `CYBERLAUNCHER_USER_DATA_DIR` | `electron/main.ts` | Redirects `userData` to an isolated folder and renames the process to `CyberLauncher Media`. | Screenshots, demo videos and any run that must not touch your normal profile. `npm run shots` and `npm run demo` set it themselves. |
| `PORTABLE_EXECUTABLE_DIR` | `electron/main.ts` | Stores configuration in a `data` folder beside the portable executable. Also disables in-app updates. | Set by electron-builder for the portable target. Do not set it by hand for a normal install. |
| `PORTABLE_EXECUTABLE_FILE` | `electron/main.ts` | Identifies the running portable executable. | Set by electron-builder. Read-only for the app. |
| `VITE_DEV_SERVER_URL` | `vite.config.ts` | Overrides the URL the Electron main process loads in development. | Only when you run the Vite server somewhere other than the default `npm run dev` address. |
| `DISABLE_HMR` | `vite.config.ts` | Disables Vite hot module replacement when set to `true`. | Agents and scripted edits that should not trigger hot reloads. The flag only disables HMR, not the dev server. |
| `TEST_STORE_APP_ID` | `tests/store-app-launch.test.ts` | Opts into a live Microsoft Store activation test with the given AUMID. | Only when you want to exercise a real installed Store app. The test is skipped otherwise. |

`APPDATA`, `LOCALAPPDATA`, `ProgramData`, `PUBLIC`, `WINDIR` and `SystemRoot` are read as fallbacks for
Windows paths. They are standard system variables, not CyberLauncher settings.

## The `--start-minimized` flag

`electron/main.ts` accepts `--start-minimized` (also `--start-minimized=true`) and boots the app straight to
the tray. The Windows login item uses it when **Launch with Windows** and **Start Minimized** are both on.

Use it for a manual check without registering a login item:

```bash
npm run build:electron
release\win-unpacked\CyberLauncher.exe --start-minimized
```

On a second instance the flag is ignored, so launching the app again while it is already running focuses the
existing window instead of opening a second copy in the tray.

## Not environment variables

These are build-time defines and internal flags that are not configurable by environment:

- `__APP_VERSION__` is injected by `vite.config.ts` from `package.json`.
- `--remote-debugging-port` is only passed by `npm run cyberbot:review:inspect` on loopback.
- `CSC_IDENTITY_AUTO_DISCOVERY` is set by the release workflow to keep local signing out of CI.

## Quality guards

`npm run lint` typechecks the project. `npm run lint:hooks` runs ESLint over `src/` with the classic
React hook rules (`rules-of-hooks` as an error, `exhaustive-deps` as a warning), and CI runs both.

Keep the hook guard at zero findings. It is clean today, and a new warning is usually a real stale
closure or a dependency that should be named explicitly. When a dependency is intentionally omitted,
explain why next to the directive that suppresses it instead of leaving the warning unresolved.

`npm run i18n:check` validates the six catalogs and `npm run docs:check` validates documentation links,
quoted catalog keys and settings tab names.

## Related

- [Building from source](../README.md#building-from-source-developers)
- [Screenshot and demo scripts](../scripts/capture-shots.mjs) (`npm run shots`, `npm run demo`)
- [CyberBot review workflow](cyberbot-workflow.md)
- [Store app activation](store-app-launch.md)
