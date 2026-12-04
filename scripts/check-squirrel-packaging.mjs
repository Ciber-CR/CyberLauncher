import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';

if (process.platform !== 'win32') throw new Error('The Squirrel packaging review requires Windows.');
const require = createRequire(import.meta.url);
const release = fs.realpathSync.native(path.resolve('release'));
const appDirectory = fs.realpathSync.native(path.resolve(process.argv[2] ?? 'release/win-unpacked'));
const relativeApp = path.relative(release, appDirectory);
assert.ok(relativeApp && !relativeApp.startsWith('..') && !path.isAbsolute(relativeApp), 'Review input must be inside release.');
assert.ok(fs.existsSync(path.join(appDirectory, 'CyberLauncher.exe')));
assert.ok(fs.existsSync(path.join(appDirectory, 'resources', 'app.asar')));

const scratch = fs.realpathSync.native(fs.mkdtempSync(path.join(tmpdir(), 'cyberlauncher-squirrel-review-')));
const scratchParent = path.resolve(fs.realpathSync.native(tmpdir()));
assert.equal(path.dirname(scratch), scratchParent);
const temporary = path.join(scratch, 'temporary');
fs.mkdirSync(temporary);
const control = path.join(temporary, 'unrelated-control');
fs.mkdirSync(control);
fs.writeFileSync(path.join(control, 'keep.txt'), 'keep');
const output = fs.mkdtempSync(path.join(release, 'squirrel-review-'));
const configFile = path.join(scratch, 'review.cjs');
fs.writeFileSync(configFile, `
  const config = require(${JSON.stringify(path.resolve('electron-builder.cjs'))});
  module.exports = { ...config,
    directories: { ...config.directories, output: ${JSON.stringify(output)} },
    squirrelWindows: { ...config.squirrelWindows,
      iconUrl: 'https://raw.githubusercontent.com/CyberGems/CyberLauncher/main/public/icon.ico',
      remoteReleases: false, msi: false }
  };
`);

const result = spawnSync(process.execPath, [require.resolve('electron-builder/cli.js'),
  '--win', 'squirrel', '--prepackaged', appDirectory, '--publish', 'never', '--config', configFile], {
  stdio: 'inherit', timeout: 600000,
  env: { ...process.env, TEMP: temporary, TMP: temporary, TMPDIR: temporary, CSC_IDENTITY_AUTO_DISCOVERY: 'false' },
});
assert.ifError(result.error);
assert.equal(result.status, 0, `Squirrel build failed; review files retained at ${scratch}`);
assert.equal(fs.readFileSync(path.join(control, 'keep.txt'), 'utf8'), 'keep');
assert.deepEqual(fs.readdirSync(temporary).filter(name => name.startsWith('si-')), [], 'Squirrel left tracked temporary directories behind.');

const artifacts = [];
function collect(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) collect(file);
    else if (entry.isFile() && fs.statSync(file).size > 0) artifacts.push(file);
  }
}
collect(output);
for (const expected of [/\.exe$/i, /\.nupkg$/i, /[\\/]RELEASES$/]) {
  assert.ok(artifacts.some(file => expected.test(file)), `Missing Squirrel artifact: ${expected}`);
}
// This root was created by this check and verified as a direct child of the temp directory.
assert.equal(path.dirname(path.resolve(scratch)), scratchParent);
fs.rmSync(scratch, { recursive: true, force: true, maxRetries: 6 });
console.log('Squirrel installer, NuGet package and RELEASES generated; tracked temporary directories cleaned.');
console.log(`Review artifacts: ${output}`);
