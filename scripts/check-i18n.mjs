import { auditIdenticalValues } from './lib/i18n-identical.mjs';
import { nativeUiLiterals, htmlUiLiterals, generatedHtmlLiterals } from './lib/i18n-native.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import { literalTranslationKeys, rendererReferences, rendererUiLiterals, sourceKeyFamilies } from './lib/i18n-renderer.mjs';

const SOURCE_DIRS = ['src', 'shared', 'electron'];
const SOURCE_EXTENSION = /\.(?:[cm]?[jt]sx?)$/;
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const placeholders = (value) => [...new Set([...value.matchAll(/\{([\w]+)\}/g)].map((m) => m[1]))].sort().join(',');

/** Read-only catalog, renderer UI and finite-key validation. */
export function auditLocalization(root) {
  const problems = [];
  const report = (category, detail) => problems.push({ category, detail });
  function readJson(file) {
    try {
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (error) {
      report('Unreadable JSON', `${path.relative(root, file)}: ${error.message}`);
      return undefined;
    }
  }

  const registryPath = path.join(root, 'shared/i18n/languages.json');
  const registry = readJson(registryPath);
  const languages = [];
  if (!isRecord(registry) || !Array.isArray(registry.languages) || !registry.languages.length) {
    report('Invalid registry', 'Expected a nonempty languages array.');
  } else {
    const seen = new Set();
    for (const entry of registry.languages) {
      if (!isRecord(entry) || typeof entry.code !== 'string' || !/^[a-z]{2,3}(?:-[A-Za-z0-9]+)*$/.test(entry.code)) {
        report('Invalid registry', 'Every language needs a safe canonical code.');
        continue;
      }
      if (seen.has(entry.code)) {
        report('Invalid registry', `Duplicate language code: ${entry.code}`);
        continue;
      }
      seen.add(entry.code);
      languages.push(entry);
      for (const field of ['nativeName', 'htmlLang', 'intlLocale', 'nsisLanguage']) {
        if (typeof entry[field] !== 'string' || !entry[field].trim()) {
          report('Invalid registry', `${entry.code}: missing ${field}`);
        }
      }
      for (const field of ['htmlLang', 'intlLocale']) {
        if (typeof entry[field] !== 'string' || !entry[field].trim()) continue;
        try {
          const canonical = Intl.getCanonicalLocales(entry[field])[0];
          if (canonical !== entry[field] || new Intl.Locale(canonical).language !== entry.code.split('-')[0]) {
            report('Invalid registry', `${entry.code}: inconsistent ${field}: ${entry[field]}`);
          }
        } catch {
          report('Invalid registry', `${entry.code}: invalid ${field}: ${entry[field]}`);
        }
      }
    }
    if (!seen.has(registry.defaultLanguage)) {
      report('Invalid registry', 'defaultLanguage must name a registered language.');
    }
  }

  const catalogs = new Map();
  const catalogDir = path.join(root, 'shared/i18n/locales');
  for (const { code } of languages) {
    const catalog = readJson(path.join(catalogDir, `${code}.json`));
    if (!isRecord(catalog)) {
      report('Invalid catalog', `${code}: expected a flat string catalog.`);
      continue;
    }
    catalogs.set(code, catalog);
    if (!Object.keys(catalog).length) report('Empty catalog', `${code}: no keys loaded.`);
    for (const [key, value] of Object.entries(catalog)) {
      if (!key.trim() || typeof value !== 'string') {
        report('Invalid catalog', `${code}.${key}: expected a nonempty key and string value.`);
      } else if (!value.trim()) {
        report('Empty value', `${code}.${key}`);
      }
    }
  }
  try {
    for (const file of fs.readdirSync(catalogDir)) {
      if (file.endsWith('.json') && !languages.some(({ code }) => file === `${code}.json`)) {
        report('Unregistered catalog', file);
      }
    }
  } catch (error) {
    report('Unreadable catalogs', error.message);
  }

  const reference = catalogs.get(registry?.defaultLanguage);
  if (!reference || !Object.keys(reference).length) report('Empty reference', 'No reference keys loaded.');
  if (reference) {
    for (const [code, catalog] of catalogs) {
      for (const [key, expected] of Object.entries(reference)) {
        if (!Object.hasOwn(catalog, key)) {
          report('Missing key', `${code}.${key}`);
        } else if (typeof expected === 'string' && typeof catalog[key] === 'string'
          && placeholders(expected) !== placeholders(catalog[key])) {
          report('Placeholder mismatch', `${code}.${key}`);
        }
      }
      for (const key of Object.keys(catalog)) {
        if (!Object.hasOwn(reference, key)) report('Orphaned key', `${code}.${key}`);
      }
    }
  }

  const identicalPolicy = readJson(path.join(root, 'shared/i18n/identical-values.json'));
  for (const detail of auditIdenticalValues(registry?.defaultLanguage, catalogs, identicalPolicy)) report('Unreviewed identical value', detail);

  const sources = [];
  function walk(dir) {
    try {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const file = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(file);
        else if (SOURCE_EXTENSION.test(entry.name)) sources.push(file);
      }
    } catch (error) {
      report('Unreadable sources', `${path.relative(root, dir)}: ${error.message}`);
    }
  }
  for (const dir of SOURCE_DIRS) walk(path.join(root, dir));
  if (fs.existsSync(path.join(root, 'public/tray'))) walk(path.join(root, 'public/tray'));
  if (!sources.length) report('Empty source scan', 'No source files found.');

  const referencedKeys = new Set();
  const staticCallKeys = new Set();
  let dynamicCalls = 0;
  let uiFiles = 0;
  for (const file of sources) {
    let source;
    try {
      source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
    } catch (error) {
      report('Unreadable sources', `${path.relative(root, file)}: ${error.message}`);
      continue;
    }
    for (const error of source.parseDiagnostics) {
      report('Invalid source', `${path.relative(root, file)}: ${ts.flattenDiagnosticMessageText(error.messageText, ' ')}`);
    }
    function checkKey(key, node) {
      referencedKeys.add(key);
      for (const [code, catalog] of catalogs) {
        if (!Object.hasOwn(catalog, key)) {
          const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
          report('Missing referenced key', `${path.relative(root, file)}:${line}: ${code}.${key}`);
        }
      }
    }
    const renderer = path.relative(root, file).split(path.sep)[0] === 'src';
    const native = path.relative(root, file).startsWith('electron') || path.relative(root, file).startsWith('public');
    for (const finding of [...(native ? nativeUiLiterals(source) : []), ...generatedHtmlLiterals(source)]) {
      const line = source.getLineAndCharacterOfPosition(finding.node.getStart(source)).line + 1;
      report('Untranslated native/HTML text', `${path.relative(root, file)}:${line}: ${finding.where}: ${JSON.stringify(finding.text)}`);
    }
    for (const { key, node } of sourceKeyFamilies(source)) checkKey(key, node);
    if (renderer) {
      uiFiles++;
      const { keys, keyNodes } = rendererReferences(source);
      for (const key of keys) checkKey(key.text, key);
      for (const finding of rendererUiLiterals(source, keyNodes)) {
        const line = source.getLineAndCharacterOfPosition(finding.node.getStart(source)).line + 1;
        report('Untranslated renderer text', `${path.relative(root, file)}:${line}: ${finding.where}: ${JSON.stringify(finding.text)}`);
      }
    }
    function visit(node) {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)
        && ['t', 'nativeText', 'translate'].includes(node.expression.text) && node.arguments.length) {
        const arg = node.arguments[node.expression.text === 'translate' ? 1 : 0];
        if (!arg) { report('Invalid translation call', `${path.relative(root, file)}: missing translation key`); return; }
        for (const literal of literalTranslationKeys(arg)) {
          staticCallKeys.add(literal.text);
          checkKey(literal.text, literal);
        }
        if (!ts.isStringLiteral(arg) && !ts.isNoSubstitutionTemplateLiteral(arg)) dynamicCalls++;
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  function auditHtmlDirectory(dir) {
    let entries;
    try { entries = fs.readdirSync(dir); }
    catch (error) { report('Unreadable HTML sources', `${path.relative(root, dir)}: ${error.message}`); return; }
    for (const name of entries) if (name.endsWith('.html')) {
      const file = path.join(dir, name);
      try {
        for (const finding of htmlUiLiterals(fs.readFileSync(file, 'utf8'))) {
          report('Untranslated native/HTML text', `${path.relative(root, file)}: ${finding.where}: ${JSON.stringify(finding.text)}`);
        }
      } catch (error) { report('Unreadable HTML sources', `${path.relative(root, file)}: ${error.message}`); }
    }
  }
  auditHtmlDirectory(root);
  const trayDir = path.join(root, 'public/tray');
  if (fs.existsSync(trayDir)) auditHtmlDirectory(trayDir);
  if (!staticCallKeys.size) report('Empty key scan', 'No static t() keys found; the scan cannot prove coverage.');
  if (!uiFiles) report('Empty renderer scan', 'No renderer source files found.');
  return { problems, languages: languages.map(({ code }) => code), catalogKeyCount: Object.keys(reference ?? {}).length,
    sourceFiles: sources.length, referencedKeys: referencedKeys.size, dynamicCalls, uiFiles };
}

export function formatFailureSummary(problems) {
  const counts = new Map();
  for (const { category } of problems) counts.set(category, (counts.get(category) ?? 0) + 1);
  const sorted = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return [`Localization: ${problems.length} problem(s) found:`,
    ...sorted.map(([category, count]) => `  ${category.padEnd(32)} ${count}`)].join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 2 || args[0] !== '--root')) {
    console.error('Usage: node scripts/check-i18n.mjs [--root <repository>]');
    process.exitCode = 1;
  } else {
    const root = args.length ? path.resolve(args[1]) : fileURLToPath(new URL('../', import.meta.url));
    const result = auditLocalization(root);
    if (result.problems.length) {
      for (const { category, detail } of result.problems) console.error(`- ${category}: ${detail}`);
      console.error(formatFailureSummary(result.problems));
      process.exitCode = 1;
    } else {
      console.log(`Localization: ${result.languages.join(', ')}; ${result.catalogKeyCount} keys per catalog; `
        + `${result.referencedKeys} referenced keys checked across ${result.sourceFiles} source files.`);
      console.log(`Renderer UI checked in ${result.uiFiles} files; conditional keys and reviewed key tables included. `
        + `${result.dynamicCalls} nonliteral t() calls remain visible for review; literal/generated HTML is checked; arbitrary runtime data flow is not proven.`);
    }
  }
}
