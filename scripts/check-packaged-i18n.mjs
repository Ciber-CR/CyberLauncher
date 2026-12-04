import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { catalogsIn } from './lib/i18n-bundles.mjs';
const require = createRequire(import.meta.url);
const { readAsar } = require('app-builder-lib/out/asar/asar');
const archivePath = process.argv[2];
if (!archivePath) throw new Error('Usage: node scripts/check-packaged-i18n.mjs <app.asar>');
const registry = JSON.parse(fs.readFileSync('shared/i18n/languages.json', 'utf8'));
const expected = new Map(registry.languages.map(({ code }) => [code, JSON.parse(fs.readFileSync(`shared/i18n/locales/${code}.json`, 'utf8'))]));
const archive = await readAsar(archivePath);
for (const [surface, files] of [
  ['native', [path.join('dist-electron', 'main.js')]],
  ['renderer', Object.keys(archive.getNode(path.join('dist', 'assets'))?.files ?? {}).filter(name => name.endsWith('.js')).map(name => path.join('dist', 'assets', name))],
]) {
  const found = new Set();
  for (const file of files) for (const code of catalogsIn((await archive.readFile(file)).toString('utf8'), expected)) found.add(code);
  for (const code of expected.keys()) if (!found.has(code)) throw new Error(`${surface}: complete ${code} catalog missing or changed inside ${path.basename(archivePath)}`);
  console.log(`Packaged ${surface} catalogs verified: ${[...found].join(', ')}`);
}
