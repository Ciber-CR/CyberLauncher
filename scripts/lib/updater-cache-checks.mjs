import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

// Run against both installed dependencies and the code extracted from app.asar.
export async function checkUpdaterCache(require, root) {
  const isEqual = require('lodash.isequal');
  assert.equal(typeof isEqual, 'function');
  assert.equal(isEqual({ n: -0, list: [1, NaN] }, { list: [1, NaN], n: 0 }), true);
  assert.equal(isEqual(Object.assign(Object.create(null), { version: '2' }), { version: '2' }), true);
  assert.equal(isEqual({ files: [{ size: 1 }] }, { files: [{ size: 2 }] }), false);
  const { DownloadedUpdateHelper } = require('electron-updater/out/DownloadedUpdateHelper');
  const cache = path.join(root, 'cache');
  const pending = path.join(cache, 'pending');
  const file = path.join(pending, 'update.exe');
  const bytes = Buffer.from('Local update cache fixture, never executed.');
  const sha512 = createHash('sha512').update(bytes).digest('base64');
  const info = { url: 'update.exe', sha512, size: bytes.length };
  const manifest = { version: '2.0.0', files: [info], releaseNotes: 'Fixture' };
  const resolved = { url: new URL('https://example.invalid/update.exe'), info };
  const log = { info() {}, warn() {} };
  await fs.mkdir(pending, { recursive: true });
  await fs.writeFile(file, bytes);
  const helper = new DownloadedUpdateHelper(cache);
  await helper.setDownloadedFile(file, null, manifest, resolved, 'update.exe', true);
  assert.equal(await helper.validateDownloadedPath(file, { releaseNotes: 'Fixture', files: [structuredClone(info)], version: '2.0.0' }, { ...resolved, info: structuredClone(info) }, log), file);
  for (const changed of [
    { ...manifest, version: '2.0.1' },
    { ...manifest, releaseNotes: 'Changed' },
    ...['url', 'sha512', 'size'].map(key => ({ ...manifest, files: [{ ...info, [key]: key === 'size' ? 1 : 'changed' }] })),
  ]) assert.equal(await helper.validateDownloadedPath(file, changed, resolved, log), null);
  for (const key of ['url', 'sha512', 'size']) {
    assert.equal(await helper.validateDownloadedPath(file, manifest, { ...resolved, info: { ...info, [key]: 'changed' } }, log), null);
  }
  assert.equal(await new DownloadedUpdateHelper(cache).validateDownloadedPath(file, manifest, resolved, log), file);
  await fs.writeFile(file, 'corrupt payload');
  assert.equal(await new DownloadedUpdateHelper(cache).validateDownloadedPath(file, manifest, resolved, log), null);
  assert.deepEqual(await fs.readdir(pending), []);
  await fs.writeFile(file, bytes);
  await helper.setDownloadedFile(file, null, manifest, resolved, 'update.exe', true);
  assert.equal(await new DownloadedUpdateHelper(cache).validateDownloadedPath(file, manifest, { ...resolved, info: { ...info, sha512: 'changed' } }, log), null);
  await fs.writeFile(path.join(pending, 'update-info.json'), '{invalid');
  assert.equal(await new DownloadedUpdateHelper(cache).validateDownloadedPath(file, manifest, resolved, log), null);
  const control = path.join(root, 'untouched.exe');
  await fs.writeFile(control, bytes);
  await fs.writeFile(path.join(pending, 'update-info.json'), JSON.stringify({ fileName: '../../untouched.exe', sha512 }));
  assert.equal(await new DownloadedUpdateHelper(cache).validateDownloadedPath(file, manifest, resolved, log), null);
  assert.deepEqual(await fs.readFile(control), bytes);
  assert.equal(await helper.validateDownloadedPath(file, manifest, resolved, log), null);
}
