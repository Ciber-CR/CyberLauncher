import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { auditInstaller } from '../scripts/check-installer-langs.mjs';
import { auditIdenticalValues } from '../scripts/lib/i18n-identical.mjs';
import { LANGUAGES } from '../shared/i18n/languages';
import { translations } from '../shared/i18n/catalogs';
import { cyberBotPhraseKeyForCount } from '../src/components/companion/cyberBotPhrases';

const root = path.resolve('.');
test('the effective electron-builder configuration and NSIS macros follow the only locale registry', async () => {
  const result = await auditInstaller(root);
  assert.deepEqual(result.problems, []);
  assert.equal(result.languages.length, LANGUAGES.length);
  assert.equal(result.macros.length, LANGUAGES.length);
  assert.equal(result.config.nsis.artifactName, '${productName}-Setup-${version}.${ext}');
  assert.ok(result.languages.includes('pt_BR'));
});

for (const corruption of ['missing language', 'selector hidden', 'wrong Portuguese region', 'missing reinstall selector', 'uncataloged installer string']) {
  test(`installer guard rejects ${corruption}`, async t => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cyberlauncher-installer-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    fs.mkdirSync(path.join(dir, 'shared/i18n'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'electron'));
    fs.copyFileSync(path.join(root, 'shared/i18n/languages.json'), path.join(dir, 'shared/i18n/languages.json'));
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'fixture', version: '0.0.0' }));
    const original = (await auditInstaller(root)).config;
    // A mutable JSON fixture lets each case corrupt otherwise readonly builder options.
    const config = JSON.parse(JSON.stringify(original));
    if (corruption === 'missing language') config.nsis.installerLanguages.pop();
    if (corruption === 'selector hidden') config.nsis.displayLanguageSelector = false;
    if (corruption === 'wrong Portuguese region') config.nsis.installerLanguages[config.nsis.installerLanguages.indexOf('pt_BR')] = 'pt_PT';
    fs.writeFileSync(path.join(dir, 'electron-builder.cjs'), `module.exports = ${JSON.stringify(config)};`);
    let include = fs.readFileSync(path.join(root, 'electron/installer.nsh'), 'utf8');
    if (corruption === 'missing reinstall selector') include = include.replace('!define MUI_LANGDLL_ALWAYSSHOW', '');
    if (corruption === 'uncataloged installer string') include += '\nLangString Untranslated 1033 "Untranslated"';
    fs.writeFileSync(path.join(dir, 'electron/installer.nsh'), include);
    assert.ok((await auditInstaller(dir)).problems.length);
  });
}

test('identical English values require an exact per-locale key, value and reason', () => {
  const catalogs = new Map([['en', { brand: 'CyberLauncher', title: 'Save' }], ['de', { brand: 'CyberLauncher', title: 'Speichern' }]]);
  const approved = { de: { brand: { value: 'CyberLauncher', reason: 'Product brand' } } };
  assert.deepEqual(auditIdenticalValues('en', catalogs, approved), []);
  catalogs.get('de')!.title = 'Save';
  assert.ok(auditIdenticalValues('en', catalogs, approved).some(p => p.includes('de.title')));
  assert.ok(auditIdenticalValues('en', catalogs, { de: { brand: { value: 'changed', reason: 'Brand' } } }).some(p => p.includes('stale')));
  assert.ok(auditIdenticalValues('en', catalogs, { de: { brand: { value: 'CyberLauncher', reason: '' } } }).some(p => p.includes('brand')));
});

test('every reachable shipped plural category has an explicit count phrase, including millions', () => {
  for (const { code, intlLocale } of LANGUAGES) {
    const rules = new Intl.PluralRules(intlLocale);
    assert.ok(rules.resolvedOptions().pluralCategories.every(category => ['one', 'many', 'other'].includes(category)));
    for (const count of [0, 1, 2, 1000000, 2000000]) {
      const key = cyberBotPhraseKeyForCount('cyberbot_chat_click_2', String(count), code);
      assert.ok(translations[code][key]);
      if (count !== 0 && rules.select(count) === 'many') assert.equal(key, 'cyberbot_chat_click_2_many');
    }
  }
});

test('packaged catalog checks resolve bundler-hoisted strings and reject partial or altered catalogs', async () => {
  const { catalogsIn } = await import('../scripts/lib/i18n-bundles.mjs');
  const expected = new Map([['de', { hello: 'Hallo', save: 'Speichern' }]]);
  assert.deepEqual([...catalogsIn('const hello="Hallo", save="Speichern"; const catalog={ hello, save };', expected)], ['de']);
  assert.deepEqual([...catalogsIn('const h="Hallo"; const catalog={hello:h,save:"Speichern"};', expected)], ['de']);
  for (const source of ['const catalog={hello:"Hallo"};', 'const catalog={hello:"Hallo",save:"Save"};', 'const catalog={hello:runtime(),save:"Speichern"};', 'const save="wrong"; { const save="Speichern"; } const catalog={hello:"Hallo",save};']) {
    assert.deepEqual([...catalogsIn(source, expected)], []);
  }
});
