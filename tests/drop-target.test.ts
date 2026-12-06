import assert from 'node:assert/strict';
import test from 'node:test';

import { isFolderDrop } from '../shared/drop-target.ts';

test('a resolved folder is not accepted as a desktop drop', () => {
  assert.equal(isFolderDrop({ name: 'Docs', path: 'C:\\Docs', ext: '', exists: true, iconPath: '', isDirectory: true }), true);
});

test('files, shortcuts and unresolved drops stay eligible', () => {
  assert.equal(isFolderDrop({ name: 'app', path: 'C:\\app.exe', ext: '.exe', exists: true, iconPath: '', isDirectory: false }), false);
  assert.equal(isFolderDrop({ name: 'link', path: 'C:\\app.lnk', ext: '.lnk', exists: true, iconPath: '' }), false);
  assert.equal(isFolderDrop(null), false);
});
