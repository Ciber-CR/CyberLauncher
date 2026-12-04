import { translations, type TranslationKey } from './catalogs';
import { resolveLanguage } from './languages';

/** Interpolate plain text once; parameter values cannot become new placeholders. */
export function translate(language: unknown, key: TranslationKey, params: Record<string, string | number> = {}): string {
  return translations[resolveLanguage(language)][key].replace(/\{(\w+)\}/g, (token, name) => Object.hasOwn(params, name) ? String(params[name]) : token);
}
