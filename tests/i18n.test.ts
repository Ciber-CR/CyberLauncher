import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test, type TestContext } from 'node:test';
import registry from '../shared/i18n/languages.json';
import { translations } from '../shared/i18n/catalogs';
import { translations as facadeTranslations } from '../src/locales';
import {
  DEFAULT_LANGUAGE, LANGUAGES, LANGUAGE_CODES, isLanguageCode,
  languageInfo, normalizeLanguage, resolveLanguage,
} from '../shared/i18n/languages';
import { auditLocalization, formatFailureSummary } from '../scripts/check-i18n.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const guard = path.join(root, 'scripts/check-i18n.mjs');
const referenceCode = registry.defaultLanguage;
const otherCode = registry.languages.find(({ code }) => code !== referenceCode)!.code;

function fixture(t: TestContext) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cyberlauncher-i18n-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const sub of ['src', 'shared/i18n/locales', 'electron']) fs.mkdirSync(path.join(dir, sub), { recursive: true });
  const writeJson = (rel: string, value: unknown) => fs.writeFileSync(path.join(dir, rel), JSON.stringify(value));
  const writeCatalog = (code: string, value: unknown) => writeJson(`shared/i18n/locales/${code}.json`, value);
  writeJson('shared/i18n/languages.json', registry);
  for (const { code } of registry.languages) writeCatalog(code, { welcome: 'Welcome {name}', goodbye: 'Goodbye' });
  fs.writeFileSync(path.join(dir, 'src/screen.tsx'), "const screen = <p>{t('welcome', { name: 'Alex' })}</p>;");
  return { dir, writeJson, writeCatalog, audit: () => auditLocalization(dir) };
}

test('facade and shared loader expose exactly the registered catalogs and reference keys', () => {
  assert.equal(facadeTranslations, translations);
  assert.deepEqual(Object.keys(translations).sort(), [...LANGUAGE_CODES].sort());
  assert.equal(DEFAULT_LANGUAGE, registry.defaultLanguage);
  for (const entry of LANGUAGES) {
    const onDisk = JSON.parse(fs.readFileSync(path.join(root, `shared/i18n/locales/${entry.code}.json`), 'utf8'));
    assert.deepEqual(translations[entry.code], onDisk);
    assert.deepEqual(Object.keys(onDisk).sort(), Object.keys(translations[DEFAULT_LANGUAGE]).sort());
  }
  assert.equal(auditLocalization(root).problems.length, 0);
});

test('shared metadata and resolution accept regional tags without accepting invalid stored codes', () => {
  for (const entry of LANGUAGES) {
    assert.equal(isLanguageCode(entry.code), true);
    assert.equal(isLanguageCode(entry.intlLocale), false);
    assert.equal(normalizeLanguage(entry.intlLocale.toUpperCase().replaceAll('-', '_')), entry.code);
    assert.equal(normalizeLanguage(` ${entry.htmlLang} `), entry.code);
    assert.equal(resolveLanguage(entry.code, DEFAULT_LANGUAGE), entry.code);
    assert.equal(languageInfo(entry.code), entry);
  }
  for (const invalid of [undefined, null, 12, {}, '', 'not a locale', '../../en', 'xx-XX']) {
    assert.equal(isLanguageCode(invalid), false);
    assert.equal(normalizeLanguage(invalid), undefined);
    assert.equal(resolveLanguage(invalid), DEFAULT_LANGUAGE);
    assert.equal(resolveLanguage(invalid, otherCode), otherCode);
    assert.equal(languageInfo(invalid).code, DEFAULT_LANGUAGE);
  }
});

test('guard checks TSX, JS and Electron sources but ignores comments and counts unresolved keys', (t) => {
  const f = fixture(t);
  fs.writeFileSync(path.join(f.dir, 'electron/menu.js'), 't(`goodbye`); t(computed); // t("not_a_key")');
  const result = f.audit();
  assert.deepEqual(result.problems, []);
  assert.equal(result.sourceFiles, 2);
  assert.equal(result.referencedKeys, 2);
  assert.equal(result.dynamicCalls, 1);
});

const brokenCatalogCases = [
  { name: 'missing key', category: 'Missing key', catalog: { welcome: 'Welcome {name}' } },
  { name: 'orphaned key', category: 'Orphaned key', catalog: { welcome: 'Welcome {name}', goodbye: 'Goodbye', extra: 'Extra' } },
  { name: 'blank value', category: 'Empty value', catalog: { welcome: ' \n ', goodbye: 'Goodbye' } },
  { name: 'changed placeholder', category: 'Placeholder mismatch', catalog: { welcome: 'Welcome {user}', goodbye: 'Goodbye' } },
  { name: 'missing placeholder', category: 'Placeholder mismatch', catalog: { welcome: 'Welcome', goodbye: 'Goodbye' } },
  { name: 'empty catalog', category: 'Empty catalog', catalog: {} },
  { name: 'nested value', category: 'Invalid catalog', catalog: { welcome: { name: 'Welcome' }, goodbye: 'Goodbye' } },
  { name: 'nonobject catalog', category: 'Invalid catalog', catalog: [] },
];
for (const entry of brokenCatalogCases) {
  test(`guard rejects ${entry.name} in an isolated catalog`, (t) => {
    const f = fixture(t);
    f.writeCatalog(otherCode, entry.catalog);
    assert.ok(f.audit().problems.some(({ category }) => category === entry.category));
  });
}

test('guard rejects unreadable/malformed JSON and an empty reference catalog', (t) => {
  const f = fixture(t);
  fs.writeFileSync(path.join(f.dir, `shared/i18n/locales/${otherCode}.json`), '{');
  f.writeCatalog(referenceCode, {});
  const categories = f.audit().problems.map(({ category }) => category);
  assert.ok(categories.includes('Unreadable JSON'));
  assert.ok(categories.includes('Empty reference'));
});

test('guard rejects unknown static keys even when every catalog agrees', (t) => {
  const f = fixture(t);
  fs.writeFileSync(path.join(f.dir, 'electron/native.ts'), "t('missing_in_all_locales');");
  const result = f.audit();
  assert.equal(result.problems.filter(({ category }) => category === 'Missing referenced key').length, registry.languages.length);
});

test('guard rejects a source scan with no static matches or no source files', (t) => {
  const f = fixture(t);
  const source = path.join(f.dir, 'src/screen.tsx');
  fs.writeFileSync(source, 't(dynamicKey);');
  assert.ok(f.audit().problems.some(({ category }) => category === 'Empty key scan'));
  fs.unlinkSync(source);
  assert.ok(f.audit().problems.some(({ category }) => category === 'Empty source scan'));
});

test('guard rejects missing source roots and syntactically invalid sources', (t) => {
  const f = fixture(t);
  fs.rmdirSync(path.join(f.dir, 'electron'));
  fs.writeFileSync(path.join(f.dir, 'src/screen.tsx'), "const = ; t('welcome');");
  const result = f.audit();
  assert.ok(result.problems.some(({ category }) => category === 'Unreadable sources'));
  assert.ok(result.problems.some(({ category }) => category === 'Invalid source'));
});

const invalidRegistries = [
  null,
  { ...registry, languages: [] },
  { ...registry, defaultLanguage: 'not-registered' },
  { ...registry, languages: [...registry.languages, registry.languages[0]] },
  { ...registry, languages: [{ ...registry.languages[0], code: '../unsafe' }] },
  { ...registry, languages: [{ ...registry.languages[0], nativeName: '' }] },
  { ...registry, languages: [{ ...registry.languages[0], nsisLanguage: '' }] },
  { ...registry, languages: [{ ...registry.languages[0], htmlLang: 'not a locale' }] },
  { ...registry, languages: [{ ...registry.languages[0], intlLocale: 'xx-XX' }] },
];
for (const [index, invalid] of invalidRegistries.entries()) {
  test(`guard rejects invalid registry fixture ${index + 1}`, (t) => {
    const f = fixture(t);
    f.writeJson('shared/i18n/languages.json', invalid);
    assert.ok(f.audit().problems.some(({ category }) => category === 'Invalid registry'));
  });
}

test('guard rejects unregistered catalog files', (t) => {
  const f = fixture(t);
  f.writeCatalog('unregistered', { welcome: 'Hello' });
  assert.ok(f.audit().problems.some(({ category }) => category === 'Unregistered catalog'));
});

test('CLI returns nonzero for broken fixtures and prints the suite failure summary last', (t) => {
  const f = fixture(t);
  const valid = spawnSync(process.execPath, [guard, '--root', f.dir], { encoding: 'utf8' });
  assert.equal(valid.status, 0, valid.stderr);
  assert.match(valid.stdout, /2 keys per catalog/);
  f.writeCatalog(otherCode, { welcome: '', goodbye: 'Goodbye' });
  const invalid = spawnSync(process.execPath, [guard, '--root', f.dir], { encoding: 'utf8' });
  assert.equal(invalid.status, 1);
  assert.match(invalid.stderr, /Localization: 2 problem\(s\) found:\n {2}Empty value +1\n {2}Placeholder mismatch +1\s*$/);
  const missingRoot = spawnSync(process.execPath, [guard, '--root', path.join(f.dir, 'absent')], { encoding: 'utf8' });
  assert.equal(missingRoot.status, 1);
  assert.match(missingRoot.stderr, /Empty source scan/);
});

test('failure summary sorts categories by frequency and pads them to suite width', () => {
  assert.equal(formatFailureSummary([
    { category: 'Missing key', detail: 'one' },
    { category: 'Empty value', detail: 'two' },
    { category: 'Missing key', detail: 'three' },
  ]), `Localization: 3 problem(s) found:\n  ${'Missing key'.padEnd(32)} 2\n  ${'Empty value'.padEnd(32)} 1`);
});
