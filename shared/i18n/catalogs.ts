import en from './locales/en.json';
import es from './locales/es.json';

/** English defines the key contract; language metadata lives in languages.json. */
export type TranslationKey = keyof typeof en;

// Static bindings let Vite and Node load the same catalogs without filesystem APIs.
// The guard and runtime tests require these bindings to match the registry exactly.
export const translations = { en, es } satisfies Record<string, Record<TranslationKey, string>>;
