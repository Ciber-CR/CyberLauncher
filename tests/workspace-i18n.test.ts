import assert from 'node:assert/strict';
import { test } from 'node:test';
import fixtures from './fixtures/workspace-legacy.json';
import legacyNames from '../shared/i18n/legacy-stock-names.json';
import { DEFAULT_LANGUAGE, LANGUAGE_CODES, normalizeLanguage } from '../shared/i18n/languages';
import { translations } from '../shared/i18n/catalogs';
import {
  changeWorkspaceLanguage, normalizeWorkspaceConfig, readWorkspaceCache,
  resolveWorkspaceLanguage, workspaceSettings,
} from '../shared/i18n/workspace';
import {
  ALL_KNOWN_CATEGORY_PRESETS, doesAppMatchCategory, getDefaultCategories,
  localizeDefaultCategories, resolveAppCategoryDisplayName, resolveCategoryDisplayName,
  resolveCategoryStorageValue, resolveStockCategoryId,
} from '../shared/categories';
import { getDefaultWindowsApps, localizeStockAppNames } from '../shared/defaultApps';

function freeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    Object.freeze(value);
    for (const child of Object.values(value)) freeze(child);
  }
  return value;
}

function memberships(config: { categories: any[]; apps: any[] }) {
  return config.apps.map((app) => ({ id: app.id, categories: config.categories
    .filter((cat) => cat.id !== 'all' && doesAppMatchCategory(app.category, cat, config.categories))
    .map((cat) => cat.id) }));
}

function cacheOf(snapshot: Record<string, any>) {
  const values = new Map<string, string>([
    ['cyber_lang', snapshot.language],
    ...['apps', 'categories', 'favoriteIds', 'taskbarAppIds'].map((key) => [key, JSON.stringify(snapshot[key])] as [string, string]),
  ]);
  return { getItem: (key: string) => values.get(key) ?? null };
}

test('disk/export language wins over stale origin cache, followed by cache, OS and English', () => {
  assert.equal(resolveWorkspaceLanguage({ language: ' EN_us ' }, 'es-CR', 'es'), 'en');
  assert.equal(resolveWorkspaceLanguage({ language: 'es', settings: { language: 'en-US' } }, 'es', 'es'), 'en');
  assert.equal(resolveWorkspaceLanguage({}, 'en-US', 'es-419'), 'es');
  assert.equal(resolveWorkspaceLanguage({ language: 'invalid' }, 'ES_cr', 'invalid'), 'es');
  assert.equal(resolveWorkspaceLanguage({ language: null }, 'unsupported', 7), DEFAULT_LANGUAGE);
  for (const invalid of [undefined, null, false, 123, [], {}, '../../es']) {
    assert.equal(resolveWorkspaceLanguage({ language: invalid }, 'en-US', 'es'), 'es');
  }
});

test('invalid root payloads fail before normalization can manufacture a replacement config', () => {
  for (const invalid of [null, undefined, false, 17, 'text', []]) {
    assert.throws(() => normalizeWorkspaceConfig(invalid as any, 'en-US'), /INVALID_CONFIG_OBJECT/);
  }
});

for (const [name, fixture] of Object.entries(fixtures)) {
  test(`legacy ${name} survives switches, export/import and restart without changing custom data`, () => {
    const input = freeze(structuredClone(fixture));
    const original = JSON.stringify(input);
    let snapshot = normalizeWorkspaceConfig(input, 'fr-FR', 'es');
    const originalMemberships = memberships(fixture);
    const expectedCustomApps = fixture.apps.filter((app) => app.id !== 1001).map((app) => ({ id: app.id, name: app.name }));
    const expectedCustomCategories = fixture.categories.filter((cat) => ['browsers', 'work'].includes(cat.id));
    for (const code of [...LANGUAGE_CODES, ...LANGUAGE_CODES, ...LANGUAGE_CODES]) {
      snapshot = changeWorkspaceLanguage(snapshot, code);
      assert.equal(snapshot.language, code);
      assert.deepEqual(memberships(snapshot), originalMemberships);
      assert.deepEqual(snapshot.apps.filter((app) => app.id !== 1001).map((app) => ({ id: app.id, name: app.name })), expectedCustomApps);
      assert.deepEqual(snapshot.categories.filter((cat) => ['browsers', 'work'].includes(cat.id)), expectedCustomCategories);
      assert.deepEqual(snapshot.favoriteIds, fixture.favoriteIds);
      assert.deepEqual(snapshot.taskbarAppIds, fixture.taskbarAppIds);
      assert.deepEqual(snapshot.extra, fixture.extra);
      assert.deepEqual(snapshot.apps.map(({ name, category, ...rest }) => rest), fixture.apps.map(({ name, category, ...rest }) => rest));
      const exported = { version: 2, apps: snapshot.apps, categories: snapshot.categories,
        favoriteIds: snapshot.favoriteIds, taskbarAppIds: snapshot.taskbarAppIds, settings: { language: code } };
      const imported = normalizeWorkspaceConfig(JSON.parse(JSON.stringify(exported)), 'es-CR', 'en');
      assert.deepEqual(imported.apps, snapshot.apps);
      assert.deepEqual(imported.categories, snapshot.categories);
      const restarted = normalizeWorkspaceConfig(JSON.parse(JSON.stringify(snapshot)), 'fr-FR', 'invalid');
      assert.deepEqual(restarted, snapshot);
      const cached = readWorkspaceCache(cacheOf(snapshot), 'fr-FR');
      assert.equal(cached.language, code);
      assert.deepEqual(cached.apps, snapshot.apps);
      assert.deepEqual(cached.categories, snapshot.categories);
      assert.deepEqual(cached.favoriteIds, snapshot.favoriteIds);
      assert.deepEqual(cached.taskbarAppIds, snapshot.taskbarAppIds);
    }
    assert.equal(JSON.stringify(input), original);
  });
}

test('nested export preferences cannot replace root workspace arrays and references', () => {
  const input = { ...fixtures.flatSpanish, settings: { language: 'en-US', apps: [], categories: [], favoriteIds: [] } };
  const flat = workspaceSettings(input);
  assert.equal(flat.apps, input.apps);
  assert.equal(flat.categories, input.categories);
  assert.equal(flat.favoriteIds, input.favoriteIds);
  const normalized = normalizeWorkspaceConfig(input);
  assert.deepEqual(normalized.settings.favoriteIds, []); // Retain legacy metadata without applying it to the workspace.
  assert.deepEqual(normalized.favoriteIds, input.favoriteIds);
  assert.deepEqual(memberships(normalized), memberships(input));
});

test('an explicit switch synchronizes nested and flat preferences and keeps unknown fields', () => {
  const result = changeWorkspaceLanguage(fixtures.exportedEnglish, 'es');
  assert.equal(result.language, 'es');
  assert.equal(result.settings.language, 'es');
  assert.equal(result.settings.extraPreference, 'keep this');
  assert.deepEqual(normalizeWorkspaceConfig(JSON.parse(JSON.stringify(result)), 'en'), result);
});

test('a custom category matching a stock alias keeps its apps, display name and storage value', () => {
  const categories = [...getDefaultCategories('es'), { id: 'custom', name: 'Utilities', color: '#123456' }];
  const apps = [{ id: 1, name: 'Stock', category: 'Utilidades' }, { id: 2, name: 'Custom', category: 'Utilities' }];
  const result = localizeDefaultCategories(freeze(categories), freeze(apps), 'en');
  assert.deepEqual(result.categories.filter((cat) => ['utils', 'custom'].includes(cat.id)),
    categories.filter((cat) => ['utils', 'custom'].includes(cat.id))); // Keep both owners distinct.
  assert.equal(result.categories.find((cat) => cat.id === 'all')?.name, 'All Items');
  assert.deepEqual(result.apps, apps);
  assert.deepEqual(memberships(result), memberships({ categories, apps }));
  const t = (key: string) => translations.en[key as keyof typeof translations.en] ?? key;
  assert.equal(resolveCategoryDisplayName(categories.find((cat) => cat.id === 'utils')!, t, categories), 'Utilidades');
  assert.equal(resolveAppCategoryDisplayName('Utilities', categories, t), 'Utilities');
  assert.equal(resolveCategoryStorageValue('Utilities', categories, 'es'), 'Utilities');
  const again = localizeDefaultCategories(result.categories, result.apps, 'es');
  assert.deepEqual(again, { categories, apps });
});

test('renamed system/preset categories, custom categories and orphan labels are never rewritten', () => {
  const categories = [
    { id: 'all', name: 'My collection', color: '#111111' },
    { id: 'uncategorized', name: 'Inbox', color: '#222222' },
    { id: 'utils', name: 'My tools', color: '#333333' },
    { id: 'mine', name: 'Custom label', color: '#444444' },
  ];
  const apps = [
    { id: 1, name: 'One', category: 'My tools' },
    { id: 2, name: 'Two', category: 'Inbox' },
    { id: 3, name: 'Three', category: 'Custom label' },
    { id: 4, name: 'Orphan', category: 'Utilities' },
  ];
  for (const code of LANGUAGE_CODES) {
    const result = localizeDefaultCategories(categories, apps, code);
    assert.deepEqual(result.categories, categories);
    assert.deepEqual(result.apps, apps);
    const t = (key: any) => translations[code][key];
    assert.equal(resolveCategoryDisplayName(categories[1], t, categories), 'Inbox');
    assert.equal(resolveAppCategoryDisplayName('Utilities', categories, t), 'Utilities');
  }
});

test('every historical category alias and current catalog name remains recognizable', () => {
  for (const preset of ALL_KNOWN_CATEGORY_PRESETS) {
    for (const name of legacyNames.categories[preset.id as keyof typeof legacyNames.categories]) {
      assert.equal(resolveStockCategoryId(` ${name.toUpperCase()} `), preset.id);
    }
    for (const code of LANGUAGE_CODES) assert.equal(resolveStockCategoryId(preset.names[code]), preset.id);
  }
});

test('starter names localize only for their own stock ID and original destination', () => {
  const stock = getDefaultWindowsApps('es');
  const custom = [
    { ...stock[0], name: 'Mi calculadora' },
    { ...stock[0], path: 'C:\\Custom\\calculator.exe' },
    { ...stock[0], id: 900001 },
  ];
  assert.deepEqual(localizeStockAppNames(custom, 'en'), custom);
  const en = localizeStockAppNames(stock, 'en');
  assert.equal(en[0].name, 'Calculator');
  assert.deepEqual(localizeStockAppNames(en, 'es'), stock);
  for (const code of LANGUAGE_CODES) assert.deepEqual(localizeStockAppNames(getDefaultWindowsApps(code), code), getDefaultWindowsApps(code));
});

test('intentionally empty apps, favorites and taskbar stay empty on browser restart', () => {
  const empty = { language: 'es', apps: [], categories: [], favoriteIds: [], taskbarAppIds: [] };
  const cached = readWorkspaceCache(cacheOf(empty), 'en-US');
  assert.equal(cached.language, 'es');
  assert.deepEqual(cached.apps, []);
  assert.deepEqual(cached.favoriteIds, []);
  assert.deepEqual(cached.taskbarAppIds, []);
  assert.deepEqual(cached.categories.map((cat) => cat.id), ['uncategorized']);
});

test('missing cache uses the supported system language and registry default', () => {
  const empty = { getItem: () => null };
  const es = readWorkspaceCache(empty, 'es-CR');
  assert.equal(es.language, 'es');
  assert.equal(es.apps[0].name, 'Calculadora');
  assert.equal(readWorkspaceCache(empty, 'ja-JP').language, DEFAULT_LANGUAGE);
});

// Future OS/backup inputs are fixtures, not a second shipped-language registry.
for (const [locale, expected] of [
  ['en-US', 'en'], ['es-CR', 'es'], ['de-DE', 'en'], ['fr-FR', 'en'], ['it-IT', 'en'], ['pt-BR', 'en'],
] as const) {
  test(`planned locale fixture ${locale} preserves custom data before additional catalogs ship`, () => {
    const result = normalizeWorkspaceConfig({ ...fixtures.flatSpanish, language: locale }, locale);
    assert.equal(result.language, expected);
    assert.deepEqual(memberships(result), memberships(fixtures.flatSpanish));
    assert.equal(result.apps.find((app) => app.id === 98765)?.name, 'Mi herramienta');
    assert.equal(result.categories.find((cat) => cat.id === 'work')?.name, 'Trabajo');
    assert.equal(normalizeLanguage(locale) ?? DEFAULT_LANGUAGE, expected);
  });
}
