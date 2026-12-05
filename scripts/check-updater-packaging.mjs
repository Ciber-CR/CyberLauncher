import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { checkUpdaterCache } from './lib/updater-cache-checks.mjs';

const archivePath = process.argv[2];
if (!archivePath) throw new Error('Usage: node scripts/check-updater-packaging.mjs <app.asar>');
const require = createRequire(import.meta.url);
const builderRequire = createRequire(require.resolve('app-builder-lib/package.json'));
const asar = builderRequire('@electron/asar');
const root = await fs.mkdtemp(path.join(os.tmpdir(), 'launcher-packaged-updater-'));
try {
  // Copy pure JavaScript dependencies out of the final archive, without falling
  // back to the checkout's node_modules. Native modules and app assets stay put.
  for (const entry of asar.listPackage(archivePath)) {
    const relative = entry.replaceAll('\\', '/').replace(/^\/+/, '');
    if (!relative.startsWith('node_modules/') || !/\.(?:js|cjs|mjs|json)$/.test(relative)) continue;
    const destination = path.resolve(root, relative);
    const within = path.relative(root, destination);
    if (path.isAbsolute(within) || within.startsWith('..')) throw new Error(`Unsafe archive entry: ${entry}`);
    const archiveEntry = path.join(...relative.split('/'));
    if (asar.statFile(archivePath, archiveEntry).files) continue;
    await fs.mkdir(path.dirname(destination), { recursive: true });
    await fs.writeFile(destination, asar.extractFile(archivePath, archiveEntry));
  }
  await checkUpdaterCache(createRequire(path.join(root, 'package.json')), root);
  console.log('Packaged updater: callable equality, cache identity and SHA-512 integrity verified');
} finally {
  await fs.rm(root, { recursive: true, force: true });
}
