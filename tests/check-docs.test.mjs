import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { auditDocumentation, checkCatalogKeys, checkLinks, checkSettingsTabs, normalizeAnchor } from '../scripts/check-docs.mjs';

function tempRepo(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cyberlauncher-docs-'));
  for (const [relative, content] of Object.entries(files)) {
    const target = path.join(root, relative);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content, 'utf8');
  }
  return root;
}

const catalog = JSON.stringify({
  tab_general: 'GENERAL',
  tab_backup: 'BACKUP & DATA',
  known_key: 'A real key',
});

test('a missing relative file is reported', () => {
  const root = tempRepo({ 'README.md': 'See [the guide](docs/missing.md).\n' });
  const problems = checkLinks(root, ['README.md']);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /Broken link/);
});

test('a missing anchor is reported, a present one passes', () => {
  const root = tempRepo({
    'README.md': 'See [ok](#introduction) and [bad](#removed-section).\n\n## 👋 Introduction\n',
  });
  const problems = checkLinks(root, ['README.md']);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /removed-section/);
});

test('emoji and leading punctuation do not break a valid anchor', () => {
  assert.equal(normalizeAnchor('️-why-cyberlauncher'), normalizeAnchor('Why CyberLauncher?'));
});

test('an em dash anchor still matches its heading', () => {
  const root = tempRepo({
    'README.md': '[x](#option-c--both)\n\n## Option C — Both\n',
  });
  assert.deepEqual(checkLinks(root, ['README.md']), []);
});

test('an unknown catalog key is reported and a known one passes', () => {
  const root = tempRepo({
    'shared/i18n/locales/en.json': catalog,
    'README.md': 'Use `known_key` and `removed_key`.\nAlso `cyber_lang`.\n',
  });
  const problems = checkCatalogKeys(root, ['README.md']);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /removed_key/);
});

test('an unknown settings tab is reported and a known one passes', () => {
  const root = tempRepo({
    'shared/i18n/locales/en.json': catalog,
    'README.md': 'Go to `Settings → BACKUP & DATA → Export`.\nDo not use `Settings → WS SCANNER`.\n',
  });
  const problems = checkSettingsTabs(root, ['README.md']);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /WS SCANNER/);
});

test('a clean repository has no problems', () => {
  const root = tempRepo({
    'shared/i18n/locales/en.json': catalog,
    'README.md': '# Title\n\nSee [this](#title) and `known_key`.\n',
  });
  assert.deepEqual(auditDocumentation(root), []);
});
