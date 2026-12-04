import registry from './languages.json';
import type { translations } from './catalogs';

/** Derive the type from catalog bindings instead of maintaining another code list. */
export type LanguageCode = keyof typeof translations;

export interface LanguageEntry {
  code: LanguageCode;
  nativeName: string;
  htmlLang: string;
  intlLocale: string;
  nsisLanguage: string;
}

// JSON string values widen to string. The localization guard validates these
// metadata entries and tests check them against the actual bundled catalogs.
export const LANGUAGES: readonly LanguageEntry[] = registry.languages as LanguageEntry[];
export const DEFAULT_LANGUAGE = registry.defaultLanguage as LanguageCode;
export const LANGUAGE_CODES: readonly LanguageCode[] = LANGUAGES.map(({ code }) => code);

/** Exact stored-code validation for untrusted configuration and IPC values. */
export function isLanguageCode(value: unknown): value is LanguageCode {
  return typeof value === 'string' && LANGUAGE_CODES.some((code) => code === value);
}

/** Resolve regional OS tags to a shipped code, without silently choosing a default. */
export function normalizeLanguage(value: unknown): LanguageCode | undefined {
  if (typeof value !== 'string') return undefined;
  const tag = value.trim().replaceAll('_', '-');
  try {
    const canonical = Intl.getCanonicalLocales(tag)[0];
    if (!canonical) return undefined;
    const base = new Intl.Locale(canonical).language;
    return LANGUAGES.find(({ code, htmlLang, intlLocale }) =>
      code === base || htmlLang.toLowerCase() === canonical.toLowerCase()
      || intlLocale.toLowerCase() === canonical.toLowerCase()
    )?.code;
  } catch {
    return undefined;
  }
}

/** Saved choice, then system language, then the registry's English fallback. */
export function resolveLanguage(saved: unknown, systemLanguage?: unknown): LanguageCode {
  return normalizeLanguage(saved) ?? normalizeLanguage(systemLanguage) ?? DEFAULT_LANGUAGE;
}

export function languageInfo(value: unknown): LanguageEntry {
  const code = normalizeLanguage(value) ?? DEFAULT_LANGUAGE;
  return LANGUAGES.find((entry) => entry.code === code)!;
}
