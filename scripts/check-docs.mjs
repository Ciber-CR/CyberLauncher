import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Read-only documentation guard.
 *
 * Three classes of drift broke the docs before this check existed:
 * 1. A relative link that points at a file or anchor that no longer exists.
 * 2. A catalog key quoted in prose that is not in the English catalog.
 * 3. A settings-tab name quoted in prose that is not a catalog tab label.
 *
 * Anchor validation is deliberately limited to same-file anchors and headings
 * in the target file, because GitHub generates the rest and an over-eager
 * checker would reject valid links while failing to catch real breakage.
 */

const DOC_FILES = [
  'README.md',
  'README.es.md',
  'CHANGELOG.md',
  'PRIVACY.md',
  'PRIVACY.es.md',
  'AI-DISCLOSURE.md',
  'AI-DISCLOSURE.es.md',
];

const SKIP_LINK = /^(?:https?:|mailto:|tel:|data:|javascript:)/i;

function listDocs(root) {
  const docs = DOC_FILES.filter(file => fs.existsSync(path.join(root, file)));
  const docsDir = path.join(root, 'docs');
  if (fs.existsSync(docsDir)) {
    for (const entry of fs.readdirSync(docsDir, { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith('.md')) docs.push(path.posix.join('docs', entry.name));
    }
  }
  return docs;
}

/**
 * GitHub's emoji/adjacent-punctuation slug rules are not worth replicating
 * exactly; a checker that rejects the repository's own working table of
 * contents is noise. Compare a loose form instead: lowercase letters and
 * digits only. A renamed heading or a typo still fails, while emoji, leading
 * dashes and punctuation differences are tolerated.
 */
export function normalizeAnchor(value) {
  return value
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[^\p{L}\p{N}]/gu, '');
}

function anchorsOf(markdown) {
  const anchors = new Set();
  for (const line of markdown.split(/\r?\n/)) {
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    if (heading) anchors.add(normalizeAnchor(heading[1]));
    const html = /<a\s+[^>]*(?:name|id)=["']([^"']+)["']/gi.exec(line);
    if (html) anchors.add(normalizeAnchor(html[1]));
  }
  return anchors;
}

const linkPattern = /\[[^\]]*\]\(([^)\s]+)\)/g;

/** Collect every relative link target with the location that produced it. */
export function relativeLinks(root, files) {
  const links = [];
  for (const file of files) {
    const markdown = fs.readFileSync(path.join(root, file), 'utf8');
    for (const match of markdown.matchAll(linkPattern)) {
      const target = match[1];
      if (SKIP_LINK.test(target)) continue;
      links.push({ file, target });
    }
  }
  return links;
}

export function checkLinks(root, files) {
  const problems = [];
  for (const { file, target } of relativeLinks(root, files)) {
    const [rawPath, anchor] = target.split('#');
    const targetFile = rawPath || file;
    const resolved = path.resolve(root, path.dirname(file), targetFile || '.');
    if (rawPath && !fs.existsSync(resolved)) {
      problems.push(`Broken link: ${file} -> ${target}`);
      continue;
    }
    if (!anchor) continue;
    if (!resolved.endsWith('.md')) continue;
    const anchors = anchorsOf(fs.readFileSync(resolved, 'utf8'));
    if (!anchors.has(normalizeAnchor(anchor))) {
      problems.push(`Broken anchor: ${file} -> ${target}`);
    }
  }
  return problems;
}

/**
 * Catalog keys quoted as `key_like_this` must exist in the English catalog.
 *
 * Storage keys, CSS classes and identifiers share the underscore shape, so a
 * small allow list names the ones that live outside the catalog. Anything else
 * with that shape is treated as a catalog reference.
 */
const NON_CATALOG_KEYS = new Set(['cyber_lang']);

export function checkCatalogKeys(root, files) {
  const catalogPath = path.join(root, 'shared/i18n/locales/en.json');
  if (!fs.existsSync(catalogPath)) return [];
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  const keyPattern = /`([a-z][a-z0-9]*(?:_[a-z0-9]+)+)`/g;
  const problems = [];
  for (const file of files) {
    const markdown = fs.readFileSync(path.join(root, file), 'utf8');
    const seen = new Set();
    for (const match of markdown.matchAll(keyPattern)) {
      const key = match[1];
      if (seen.has(key) || NON_CATALOG_KEYS.has(key)) continue;
      seen.add(key);
      if (!(key in catalog)) problems.push(`Unknown catalog key: ${file} -> ${key}`);
    }
  }
  return problems;
}

/**
 * Settings tab labels written as `GENERAL → ...` or `Settings → X` must match a
 * real tab label. Only the first arrow hop is checked, because deeper paths name
 * controls inside the tab, not tabs.
 */
export function checkSettingsTabs(root, files) {
  const catalogPath = path.join(root, 'shared/i18n/locales/en.json');
  if (!fs.existsSync(catalogPath)) return [];
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  const tabs = new Set(
    Object.entries(catalog)
      .filter(([key]) => key.startsWith('tab_'))
      .map(([, value]) => value.toUpperCase()),
  );
  const problems = [];
  const pattern = /(?:Settings|Configuraci[óo]n)\s*→\s*([A-Z][A-Z &]+?)(?:\s*→|`|\s{2,}|$)/gm;
  for (const file of files) {
    const markdown = fs.readFileSync(path.join(root, file), 'utf8');
    for (const match of markdown.matchAll(pattern)) {
      const label = match[1].trim();
      if (!tabs.has(label)) problems.push(`Unknown settings tab: ${file} -> ${label}`);
    }
  }
  return problems;
}

/** Print the same failure summary shape the localization guards use. */
export function printFailureSummary(problems) {
  if (!problems.length) return;
  const counts = new Map();
  for (const problem of problems) {
    const category = problem.split(':')[0];
    counts.set(category, (counts.get(category) ?? 0) + 1);
  }
  const ordered = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  console.error(`Documentation: ${problems.length} problem(s) found:`);
  for (const problem of problems) console.error(`  - ${problem}`);
  for (const [category, count] of ordered) {
    console.error(`  ${category.padEnd(32)} ${count}`);
  }
}

export function auditDocumentation(root) {
  const files = listDocs(root);
  if (!files.length) return ['No documentation files found.'];
  return [
    ...checkLinks(root, files),
    ...checkCatalogKeys(root, files),
    ...checkSettingsTabs(root, files),
  ];
}

const thisFile = fileURLToPath(import.meta.url);
const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === thisFile;
if (invokedDirectly) {
  const root = path.resolve(path.dirname(thisFile), '..');
  const problems = auditDocumentation(root);
  if (problems.length) {
    printFailureSummary(problems);
    process.exit(1);
  }
  console.log(`Documentation: ${listDocs(root).length} files checked, no problems found.`);
}
