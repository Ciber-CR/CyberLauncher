import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createDefaultIndexerSettings, driveIndexCoverage, toggleIndexedDrive } from '../shared/indexerSettings';
import { IndexerDriveButton } from '../src/components/IndexerDriveButton';
import { LANGUAGES } from '../shared/i18n/languages';
import { translations } from '../src/locales';

const freshFolders = ['Z:\\Users\\New user', 'Z:\\ProgramData\\Microsoft\\Windows\\Start Menu'];

test('fresh installation enables indexing and highlights the actual system drive as partial without adding its root', () => {
  const settings = createDefaultIndexerSettings(freshFolders);
  assert.equal(settings.enabled, true);
  assert.equal(settings.maxDepth, 2);
  assert.equal(settings.includeHiddenFolders, true);
  assert.equal(settings.indexHiddenContent, false);
  assert.deepEqual(settings.paths, freshFolders);
  assert.equal(driveIndexCoverage('Z:\\', settings.paths), 'partial');
  assert.equal(driveIndexCoverage('C:\\', settings.paths), 'none');
  assert.equal(settings.paths.includes('Z:\\'), false);
});

test('whole-drive coverage recognizes case and slash variants rather than reporting folders as a whole drive', () => {
  assert.equal(driveIndexCoverage('C:\\', ['c:/']), 'full');
  assert.equal(driveIndexCoverage('C:\\', ['c:\\Users\\Carlos\\']), 'partial');
  assert.equal(driveIndexCoverage('C:\\', ['C:\\Users', 'c:\\']), 'full');
});

test('other drives, UNC paths and drive-relative paths do not produce false highlights', () => {
  assert.equal(driveIndexCoverage('C:\\', ['D:\\Users', '\\\\server\\share', 'C:relative', 'Cousin']), 'none');
  assert.equal(driveIndexCoverage('F:\\', []), 'none');
});

test('selecting a partially covered drive adds only its root and preserves custom folders and other drives', () => {
  const paths = [...freshFolders, 'F:\\', 'D:\\Custom'];
  const before = [...paths];
  const updated = toggleIndexedDrive('Z:\\', paths);
  assert.deepEqual(updated, [...before, 'Z:\\']);
  assert.deepEqual(paths, before);
  assert.equal(driveIndexCoverage('Z:\\', updated), 'full');
});

test('removing whole-drive selection retains its selected folders and therefore returns to partial coverage', () => {
  const paths = [...freshFolders, 'z:/', 'Z:\\', 'F:\\'];
  const updated = toggleIndexedDrive('Z:\\', paths);
  assert.deepEqual(updated, [...freshFolders, 'F:\\']);
  assert.equal(driveIndexCoverage('Z:\\', updated), 'partial');
  assert.equal(driveIndexCoverage('F:\\', updated), 'full');
});

test('defaults use private path arrays so UI edits cannot mutate another settings instance', () => {
  const first = createDefaultIndexerSettings(freshFolders);
  const second = createDefaultIndexerSettings(freshFolders);
  first.paths.push('F:\\');
  assert.deepEqual(second.paths, freshFolders);
  assert.deepEqual(freshFolders, ['Z:\\Users\\New user', 'Z:\\ProgramData\\Microsoft\\Windows\\Start Menu']);
});

test('partial drive button is visibly highlighted and exposes mixed selection with a visible scope label', () => {
  const markup = renderToStaticMarkup(<IndexerDriveButton drive="C:\\" coverage="partial" disabled={false} driveLabel="Drive" scopeLabel="Selected folders" onClick={() => {}} />);
  assert.match(markup, /aria-pressed="mixed"/);
  assert.ok(markup.includes('Selected folders'));
  assert.ok(markup.includes('bg-cyan-500/10'));
  assert.ok(markup.includes('border-dashed'));
  assert.equal(markup.includes('Whole drive'), false);
});

test('full, unselected and disabled buttons retain accurate accessible selection states', () => {
  const full = renderToStaticMarkup(<IndexerDriveButton drive="F:\\" coverage="full" disabled={true} driveLabel="Drive" scopeLabel="Whole drive" onClick={() => {}} />);
  assert.match(full, /aria-pressed="true"/);
  assert.ok(full.includes('disabled=""'));
  assert.ok(full.includes('Whole drive'));
  const none = renderToStaticMarkup(<IndexerDriveButton drive="D:\\" coverage="none" disabled={false} driveLabel="Drive" onClick={() => {}} />);
  assert.match(none, /aria-pressed="false"/);
  assert.equal(none.includes('bg-cyan-500/10'), false);
});

test('scope labels and helpful description exist in every shipped catalog and render without language branches', () => {
  for (const { code } of LANGUAGES) {
    const catalog = translations[code];
    for (const key of ['idx_drive_scope_partial', 'idx_drive_scope_full', 'idx_drives_scope_help'] as const) assert.ok(catalog[key]?.trim(), `${code}: ${key}`);
    const markup = renderToStaticMarkup(<IndexerDriveButton drive="C:\\" coverage="partial" disabled={false} driveLabel={catalog.idx_drive} scopeLabel={catalog.idx_drive_scope_partial} onClick={() => {}} />);
    assert.ok(markup.includes(catalog.idx_drive_scope_partial));
    assert.match(markup, /aria-pressed="mixed"/);
  }
});
