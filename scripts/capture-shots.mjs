import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { _electron as electron } from '@playwright/test';

const SUPPORTED_LANGS = ['en', 'es'];
const LANG_LABELS = {
  en: 'English',
  es: 'Español',
};

function parseArgs(argv) {
  const opts = {
    out: 'test-results/shots',
    langs: ['en', 'es'],
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--out' && argv[i + 1]) opts.out = argv[++i];
    else if (arg === '--langs' && argv[i + 1]) {
      opts.langs = argv[++i]
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter((s) => SUPPORTED_LANGS.includes(s));
    }
  }
  if (!opts.langs.length) throw new Error(`No valid languages specified. Supported: ${SUPPORTED_LANGS.join(', ')}`);
  return opts;
}

async function waitForMainWindow(app) {
  const page = await app.firstWindow();
  await page.waitForLoadState('domcontentloaded');
  return page;
}

async function configureBounds(app, width = 1280, height = 800) {
  await app.evaluate(({ BrowserWindow }, dims) => {
    const win = BrowserWindow.getAllWindows().find((w) => !w.isDestroyed());
    if (!win) return;
    win.setSize(dims.width, dims.height);
    win.center();
    win.show();
  }, { width, height });
}

async function capture(page, outDir, filename, meta, manifest) {
  const target = path.join(outDir, filename);
  await page.waitForTimeout(250);
  await page.screenshot({ path: target });
  const stat = fs.statSync(target);
  manifest.push({ file: filename, ...meta, bytes: stat.size });
  console.log(`Captured ${filename} (${Math.round(stat.size / 1024)} KB)`);
}

async function captureLang(lang, outDir, manifest) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), `cyberlauncher-shots-${lang}-`));
  let app;

  try {
    const env = { ...process.env, CYBERLAUNCHER_USER_DATA_DIR: dataDir };
    delete env.ELECTRON_RUN_AS_NODE;

    app = await electron.launch({
      args: [path.resolve(import.meta.dirname, '..')],
      env,
    });

    const page = await waitForMainWindow(app);
    await configureBounds(app, 1280, 800);

    // 1. Onboarding in target language.
    const onboarding = page.locator('[role="dialog"][aria-labelledby="onboarding-title"]');
    await onboarding.waitFor({ state: 'visible' });
    await onboarding.locator('button[aria-pressed]', { hasText: LANG_LABELS[lang] }).click();
    await page.waitForTimeout(200);
    await capture(page, outDir, `onboarding-${lang}.png`, { lang, view: 'onboarding' }, manifest);

    // Complete onboarding -> starter categories populate workspace.
    await onboarding.locator('button[type="submit"]').click();
    await onboarding.waitFor({ state: 'hidden' });
    await page.waitForTimeout(450);
    await capture(page, outDir, `launcher-${lang}.png`, { lang, view: 'launcher' }, manifest);

    // 2. Settings -> General and Appearance.
    await page.keyboard.press('Control+,');
    const activeTab = page.locator('button[aria-current="true"]');
    await activeTab.waitFor({ state: 'visible' });
    await capture(page, outDir, `settings-general-${lang}.png`, { lang, view: 'settings-general' }, manifest);

    const tabs = activeTab.locator('..').locator('button');
    await tabs.nth(1).click();
    await page.waitForTimeout(250);
    await capture(page, outDir, `settings-appearance-${lang}.png`, { lang, view: 'settings-appearance' }, manifest);

    await page.keyboard.press('Escape');
  } finally {
    if (app) await app.close();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const outDir = path.resolve(process.cwd(), opts.out);
  fs.mkdirSync(outDir, { recursive: true });

  const manifest = [];
  for (const lang of opts.langs) {
    await captureLang(lang, outDir, manifest);
  }

  fs.writeFileSync(
    path.join(outDir, 'manifest.json'),
    JSON.stringify({ app: 'CyberLauncher', generatedAt: new Date().toISOString(), shots: manifest }, null, 2),
  );
  console.log(`Done: ${manifest.length} screenshots written to ${outDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
