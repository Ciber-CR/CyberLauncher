import assert from 'node:assert/strict';
import test from 'node:test';

import { dropShortcutName } from '../shared/drop-target.ts';

test('a dropped folder keeps its full name, including a dot', () => {
  const folder = { name: 'v1.2', path: 'C:\\Projects\\v1.2', ext: '', exists: true, iconPath: '', isDirectory: true };
  assert.equal(dropShortcutName(folder, 'v1.2'), 'v1.2');
});

test('a dropped file loses its extension', () => {
  const file = { name: 'report', path: 'C:\\docs\\report.pdf', ext: '.pdf', exists: true, iconPath: '', isDirectory: false };
  assert.equal(dropShortcutName(file, 'report.pdf'), 'report');
});

test('a shortcut keeps the resolved name', () => {
  const link = { name: 'Code', path: 'C:\\app.lnk', ext: '.lnk', exists: true, iconPath: '', isDirectory: false };
  assert.equal(dropShortcutName(link, 'app.lnk'), 'Code');
});

test('an unresolved drop falls back to the dropped file name', () => {
  assert.equal(dropShortcutName(null, 'report.pdf'), 'report');
  assert.equal(dropShortcutName(null, 'LICENSE'), 'LICENSE');
});

test('a folder without a resolved name uses the dropped name unchanged', () => {
  const unresolvedFolder = { name: '', path: '', ext: '', exists: false, iconPath: '', isDirectory: true };
  assert.equal(dropShortcutName(unresolvedFolder, 'My.Docs'), 'My.Docs');
});
