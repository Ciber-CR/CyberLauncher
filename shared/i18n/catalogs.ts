import en from './locales/en.json';
import es from './locales/es.json';
import de from './locales/de.json';
import fr from './locales/fr.json';
import it from './locales/it.json';
import pt from './locales/pt.json';

/** English defines the key contract; language metadata lives in languages.json. */
export type TranslationKey = keyof typeof en;

// Static bindings let Vite and Node load the same catalogs without filesystem APIs.
// The guard and runtime tests require these bindings to match the registry exactly.
export const translations = { en, es, de, fr, it, pt } satisfies Record<string, Record<TranslationKey, string>>;
