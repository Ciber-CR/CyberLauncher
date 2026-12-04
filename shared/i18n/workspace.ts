import { normalizeLanguage, resolveLanguage, type LanguageCode } from './languages';
import { ensureUncategorizedCategory, getDefaultCategories, localizeDefaultCategories } from '../categories';
import { DEFAULT_FAVORITE_APP_IDS, DEFAULT_TASKBAR_APP_IDS, getDefaultWindowsApps, localizeStockAppNames } from '../defaultApps';

/** Exported backups nest preferences; the native config stores them at the root. */
export function workspaceSettings<T extends Record<string, any>>(input: T): T {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('INVALID_CONFIG_OBJECT');
  const settings = input.settings;
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) return { ...input };
  const merged = { ...input, ...settings };
  // Root workspace data remains authoritative in the versioned export format.
  for (const key of ['apps', 'categories', 'favoriteIds', 'taskbarAppIds', 'launchHistory', 'scheduledTasks']) {
    if (Object.hasOwn(input, key)) merged[key] = input[key];
  }
  return merged;
}

/** A valid disk/export choice wins over the origin cache, then OS and English. */
export function resolveWorkspaceLanguage(input: Record<string, any>, systemLanguage?: unknown, cachedLanguage?: unknown): LanguageCode {
  return normalizeLanguage(workspaceSettings(input).language) ?? resolveLanguage(cachedLanguage, systemLanguage);
}

/** Canonicalize language and stock data without changing IDs or unknown settings. */
export function normalizeWorkspaceConfig<T extends Record<string, any>>(
  input: T, systemLanguage?: unknown, cachedLanguage?: unknown,
): Omit<T, 'language'> & { language: LanguageCode } {
  const settings = workspaceSettings(input);
  const language = resolveWorkspaceLanguage(input, systemLanguage, cachedLanguage);
  const hasCategories = Array.isArray(settings.categories);
  const hasApps = Array.isArray(settings.apps);
  const categories = hasCategories ? ensureUncategorizedCategory(settings.categories, language) : [];
  const localized = localizeDefaultCategories<{ id: number; name: string; category: string }>(categories, hasApps ? settings.apps : [], language);
  return {
    ...settings,
    language,
    ...(hasCategories ? { categories: localized.categories } : {}),
    ...(hasApps ? { apps: localizeStockAppNames(localized.apps, language) } : {}),
    ...(input.settings && typeof input.settings === 'object' && !Array.isArray(input.settings)
      ? { settings: { ...input.settings, language } } : {}),
  };
}

/** Explicit switches update either historical preference shape consistently. */
export function changeWorkspaceLanguage<T extends Record<string, any>>(input: T, language: LanguageCode) {
  return normalizeWorkspaceConfig({
    ...input,
    language,
    ...(input.settings && typeof input.settings === 'object' && !Array.isArray(input.settings)
      ? { settings: { ...input.settings, language } } : {}),
  });
}

/** Read one coherent browser-origin snapshot, retaining intentionally empty arrays. */
export function readWorkspaceCache(storage: { getItem(key: string): string | null }, systemLanguage?: unknown) {
  const language = resolveLanguage(storage.getItem('cyber_lang'), systemLanguage);
  const readArray = (key: string) => {
    const raw = storage.getItem(key);
    if (!raw) return undefined;
    try {
      const value = JSON.parse(raw);
      return Array.isArray(value) ? value : undefined;
    } catch {
      return undefined;
    }
  };
  return normalizeWorkspaceConfig({
    language,
    categories: readArray('categories') ?? getDefaultCategories(language),
    apps: readArray('apps') ?? getDefaultWindowsApps(language),
    favoriteIds: readArray('favoriteIds') ?? [...DEFAULT_FAVORITE_APP_IDS],
    taskbarAppIds: readArray('taskbarAppIds') ?? [...DEFAULT_TASKBAR_APP_IDS],
  }, systemLanguage);
}
