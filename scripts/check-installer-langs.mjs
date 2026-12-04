import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { getConfig } = require('app-builder-lib/out/util/config/config');
const { LangConfigurator, createAddLangsMacro } = require('app-builder-lib/out/targets/nsis/nsisLang');
const { lcid } = require('app-builder-lib/out/util/langs');
const root = fileURLToPath(new URL('../', import.meta.url));

/** Use electron-builder's effective configuration and actual NSIS language macro. */
export async function auditInstaller(projectRoot = root) {
  const problems = [];
  const registry = JSON.parse(fs.readFileSync(path.join(projectRoot, 'shared/i18n/languages.json'), 'utf8'));
  const pkg = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8'));
  const config = await getConfig(projectRoot);
  const expected = registry.languages.map(({ intlLocale }) => intlLocale.replaceAll('-', '_'));
  if (JSON.stringify(config.nsis?.installerLanguages) !== JSON.stringify(expected)) problems.push('Effective installer languages do not match registry locale metadata.');
  if (Object.hasOwn(pkg.build?.nsis ?? {}, 'installerLanguages')) problems.push('package.json contains a duplicated language list.');
  if (config.nsis?.multiLanguageInstaller !== true || config.nsis?.displayLanguageSelector !== true || config.nsis?.oneClick !== false) problems.push('The assisted multilingual installer must display its selector.');
  const languages = new LangConfigurator(config.nsis ?? {});
  const macros = [];
  createAddLangsMacro({ macro(name, lines) { macros.push(...lines); } }, languages);
  for (let index = 0; index < expected.length; index++) {
    const entry = registry.languages[index];
    const nsisName = entry.nsisLanguage === 'Spanish' ? 'SpanishInternational' : entry.nsisLanguage;
    if (!macros.includes(`!insertmacro MUI_LANGUAGE "${nsisName}"`) || !lcid[expected[index]]) problems.push(`${entry.code}: unsupported or mismatched NSIS mapping.`);
  }
  const include = fs.readFileSync(path.join(projectRoot, config.nsis?.include ?? ''), 'utf8');
  if (!/^!define MUI_LANGDLL_ALWAYSSHOW\s*$/m.test(include)) problems.push('The language selector must also be offered on reinstalls.');
  if (/^\s*LangString\b/m.test(include)) problems.push('Custom installer copy requires catalog-backed LangString coverage before adding it.');
  return { problems, languages: languages.langs, macros, config };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = await auditInstaller();
    if (result.problems.length) { result.problems.forEach(p => console.error(`- ${p}`)); process.exitCode = 1; }
    else console.log(`Installer localization: ${result.languages.join(', ')}; selector and registry mappings checked.`);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
