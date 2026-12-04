import { translate } from '../shared/i18n/translate';
import { DEFAULT_LANGUAGE, type LanguageCode } from '../shared/i18n/languages';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export async function activateStoreApp(appUserModelId: string, helperPath: string, language: LanguageCode = DEFAULT_LANGUAGE): Promise<number> {
  return new Promise((resolve, reject) => {
    // Pass the AUMID as one literal argument, never interpolate it into a shell command.
    execFile(helperPath, [appUserModelId], { windowsHide: true, timeout: 30_000, encoding: 'utf8' },
      (error, stdout, stderr) => {
        if (error) {
          reject(new Error(stderr.trim() || error.message));
          return;
        }
        const output = stdout.trim();
        const processId = Number(output);
        if (!/^\d+$/.test(output) || !Number.isSafeInteger(processId) || processId <= 0 || processId > 0xFFFFFFFF) {
          reject(new Error(translate(language, 'native_store_pid_invalid')));
          return;
        }
        resolve(processId);
      });
  });
}

export function resolveStoreAppLauncher(
  packaged: boolean, resourcesPath: string, appPath: string, mainDirectory: string, language: LanguageCode = DEFAULT_LANGUAGE,
): string {
  const candidates = packaged
    ? [path.join(resourcesPath, 'launch-store-app.exe')]
    : [
      path.join(mainDirectory, '../electron/launch-store-app.exe'),
      path.join(appPath, 'electron/launch-store-app.exe'),
    ];
  const helperPath = candidates.find(candidate => fs.existsSync(candidate));
  if (!helperPath) throw new Error(translate(language, 'native_store_helper_missing'));
  return helperPath;
}
