import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);
const builderRequire = createRequire(require.resolve('app-builder-lib/package.json'));
const installerRequire = createRequire(builderRequire.resolve('electron-winstaller/package.json'));

async function runCase(t, body, expectedStatus = 0) {
  const base = await mkdtemp(path.join(tmpdir(), 'cyberlauncher-squirrel-test-'));
  assert.equal(path.dirname(base), path.resolve(tmpdir()));
  t.after(() => rm(base, { recursive: true, force: true }));
  const script = `
    const assert = require('node:assert/strict');
    const fs = require('node:fs');
    const path = require('node:path');
    const { promisify } = require('node:util');
    const base = path.resolve(fs.realpathSync.native(process.env.CYBERLAUNCHER_TEMP_TEST_BASE));
    const temp = require(process.env.CYBERLAUNCHER_TEMP_TEST_ADAPTER);
    const { createTempDir } = require(process.env.CYBERLAUNCHER_TEMP_TEST_HELPER);
    (async () => { ${body} })().catch(error => { console.error(error); process.exitCode = 1; });
  `;
  const result = spawnSync(process.execPath, ['-e', script], { encoding: 'utf8', timeout: 15000,
    env: { ...process.env, TEMP: base, TMP: base, TMPDIR: base,
      CYBERLAUNCHER_TEMP_TEST_BASE: base,
      CYBERLAUNCHER_TEMP_TEST_ADAPTER: installerRequire.resolve('temp'),
      CYBERLAUNCHER_TEMP_TEST_HELPER: installerRequire.resolve('./lib/temp-utils.js') } });
  assert.ifError(result.error);
  assert.equal(result.status, expectedStatus, result.stderr);
  return { base, stdout: result.stdout, stderr: result.stderr };
}

test('Squirrel helper creates exclusive directories and cleans nonempty trees with callback and Promise APIs', async t => {
  await runCase(t, String.raw`
    const keep = path.join(base, 'unrelated'); fs.mkdirSync(keep);
    fs.writeFileSync(path.join(keep, 'keep.txt'), 'keep');
    const directories = await Promise.all(Array.from({ length: 12 }, () => createTempDir('si-')));
    assert.equal(new Set(directories).size, directories.length);
    for (const directory of directories) {
      assert.equal(path.dirname(directory), base);
      assert.ok(path.basename(directory).startsWith('si-'));
      if (process.platform !== 'win32') assert.equal(fs.statSync(directory).mode & 0o077, 0);
      fs.mkdirSync(path.join(directory, 'nested'));
      fs.writeFileSync(path.join(directory, 'nested', 'package.nuspec'), 'fixture');
    }
    assert.deepEqual(await promisify(temp.cleanup)(), { files: 0, dirs: 12 });
    for (const directory of directories) assert.equal(fs.existsSync(directory), false);
    assert.equal(fs.readFileSync(path.join(keep, 'keep.txt'), 'utf8'), 'keep');
    assert.deepEqual(await temp.cleanup(), { files: 0, dirs: 0 });
    assert.deepEqual(temp.cleanupSync(), { files: 0, dirs: 0 });
  `);
});

test('disabled tracking preserves untracked directories', async t => {
  await runCase(t, String.raw`
    temp.track(false);
    const untracked = await createTempDir('si-');
    assert.equal(temp.cleanupSync(), false);
    await assert.rejects(temp.cleanup(), /not tracking/);
    assert.equal(temp.track(), temp);
    const tracked = await createTempDir('si-');
    assert.deepEqual(temp.cleanupSync(), { files: 0, dirs: 1 });
    assert.equal(fs.existsSync(tracked), false);
    assert.equal(fs.existsSync(untracked), true);
  `);
});

test('unsafe prefixes and filesystem creation failures reach the Squirrel callback without leaking directories', async t => {
  await runCase(t, String.raw`
    for (const prefix of ['', '..', '../escape', '..' + String.fromCharCode(92) + 'escape', 'C:escape', 'nul' + String.fromCharCode(0) + 'name']) {
      await assert.rejects(createTempDir(prefix), TypeError);
    }
    assert.deepEqual(fs.readdirSync(base), []);
    const absent = path.join(base, 'absent');
    process.env.TEMP = absent; process.env.TMP = absent; process.env.TMPDIR = absent;
    await assert.rejects(createTempDir('si-'), { code: 'ENOENT' });
    assert.deepEqual(fs.readdirSync(base), []);
  `);
});

test('cleanup removes directory links without touching their unrelated targets', async t => {
  await runCase(t, String.raw`
    const keep = path.join(base, 'unrelated'); fs.mkdirSync(keep);
    fs.writeFileSync(path.join(keep, 'keep.txt'), 'keep');
    const kind = process.platform === 'win32' ? 'junction' : 'dir';
    const nested = await createTempDir('si-');
    fs.symlinkSync(keep, path.join(nested, 'linked'), kind);
    const replaced = await createTempDir('si-');
    assert.equal(path.dirname(replaced), base);
    fs.rmSync(replaced, { recursive: true });
    fs.symlinkSync(keep, replaced, kind);
    assert.deepEqual(await temp.cleanup(), { files: 0, dirs: 2 });
    assert.equal(fs.existsSync(nested), false);
    assert.equal(fs.existsSync(replaced), false);
    assert.equal(fs.readFileSync(path.join(keep, 'keep.txt'), 'utf8'), 'keep');
  `);
});

test('cleanup surfaces access errors, retains ownership and succeeds on retry', async t => {
  await runCase(t, String.raw`
    const directory = await createTempDir('si-');
    const failure = Object.assign(new Error('fixture-denied'), { code: 'EACCES' });
    const asyncRemove = fs.promises.rm;
    fs.promises.rm = async (target, options) => { if (target === directory) throw failure; return asyncRemove(target, options); };
    await assert.rejects(temp.cleanup(), error => error instanceof AggregateError && error.errors.includes(failure));
    fs.promises.rm = asyncRemove;
    const syncRemove = fs.rmSync;
    fs.rmSync = (target, options) => { if (target === directory) throw failure; return syncRemove(target, options); };
    assert.throws(() => temp.cleanupSync(), error => error instanceof AggregateError && error.errors.includes(failure));
    fs.rmSync = syncRemove;
    assert.equal(fs.existsSync(directory), true);
    assert.deepEqual(await temp.cleanup(), { files: 0, dirs: 1 });
    assert.equal(fs.existsSync(directory), false);
  `);
});

test('temporary-parent aliases resolve to the same native directory for creation and cleanup', async t => {
  await runCase(t, String.raw`
    const actual = path.join(base, 'actual'); fs.mkdirSync(actual);
    const alias = path.join(base, 'alias');
    fs.symlinkSync(actual, alias, process.platform === 'win32' ? 'junction' : 'dir');
    process.env.TEMP = alias; process.env.TMP = alias; process.env.TMPDIR = alias;
    const directory = await createTempDir('si-');
    assert.equal(path.dirname(directory), path.resolve(fs.realpathSync.native(actual)));
    fs.writeFileSync(path.join(directory, 'fixture.txt'), 'fixture');
    assert.deepEqual(await temp.cleanup(), { files: 0, dirs: 1 });
    assert.equal(fs.existsSync(directory), false);
    assert.equal(fs.statSync(alias).isDirectory(), true);
    assert.equal(fs.statSync(actual).isDirectory(), true);
  `);
});

for (const failure of [false, true]) {
  test(`completed Squirrel directories are removed on ${failure ? 'exception' : 'normal'} process exit`, async t => {
    const result = await runCase(t, String.raw`
      const directory = await createTempDir('si-');
      fs.writeFileSync(path.join(directory, 'package.nuspec'), 'fixture');
      await new Promise(resolve => process.stdout.write(JSON.stringify(directory), resolve));
      ${failure ? "setImmediate(() => { throw new Error('fixture-process-failure'); });" : 'process.exit(0);'}
    `, failure ? 1 : 0);
    await assert.rejects(stat(JSON.parse(result.stdout)), { code: 'ENOENT' });
  });
}

test('failed exit cleanup reports the error and changes a successful exit to failure', async t => {
  const result = await runCase(t, String.raw`
    const directory = await createTempDir('si-');
    const remove = fs.rmSync;
    fs.rmSync = (target, options) => {
      if (target === directory) throw Object.assign(new Error('fixture-exit-denied'), { code: 'EACCES' });
      return remove(target, options);
    };
    await new Promise(resolve => process.stdout.write(JSON.stringify(directory), resolve));
    process.exit(0);
  `, 1);
  assert.match(result.stderr, /Squirrel temporary directory cleanup failed/);
  assert.match(result.stderr, /fixture-exit-denied/);
  assert.equal((await stat(JSON.parse(result.stdout))).isDirectory(), true);
});
