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
    } else if (arg === '--webp' && argv[i + 1]) opts.webp = argv[++i];
  }
  if (!opts.langs.length) throw new Error(`No valid languages specified. Supported: ${SUPPORTED_LANGS.join(', ')}`);
  return opts;
}

/** Published gallery dimensions; the PNGs are resized to these exactly. */
const WEBSITE_PUBLISH = { width: 1920, height: 1043 };

/** Publishes one lossless WebP for a view; sharp is a devDependency. */
async function exportWebsiteWebp(outDir, webpOut, lang, view, filename) {
  const sharp = (await import('sharp')).default;
  fs.mkdirSync(webpOut, { recursive: true });
  const inPath = path.join(outDir, filename);
  const outPath = path.join(webpOut, `${view}-${lang}.webp`);
  let image = sharp(inPath);
  const meta = await image.metadata();
  // 125% capture machines already produce the publish size in physical pixels.
  if (meta.width !== WEBSITE_PUBLISH.width || meta.height !== WEBSITE_PUBLISH.height) {
    image = image.resize(WEBSITE_PUBLISH.width, WEBSITE_PUBLISH.height, { kernel: 'lanczos3' });
  }
  await image.webp({ lossless: true, effort: 6 }).toFile(outPath);
  const stat = fs.statSync(outPath);
  console.log(`WebP ${path.basename(outPath)} (${WEBSITE_PUBLISH.width}x${WEBSITE_PUBLISH.height}, ${Math.round(stat.size / 1024)} KB)`);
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

/**
 * Refuses to publish pixels whose content does not match the running app
 * (SUITE-CAPTURES "Verify before saving"). `check` runs in the renderer and
 * returns { ok, why }.
 */
async function assertScene(page, check, what) {
  const result = await page.evaluate(check);
  if (!result?.ok) throw new Error(`Capture assertion failed: ${result?.why || what}.`);
}

/**
 * Launch history for the throwaway profile: repeated entries rank the
 * most-used panel and recent timestamps fill the most-recent panel, so the
 * featured capture never shows empty placeholder panels.
 */
function seedHistoryFor(lang) {
  const es = lang === 'es';
  const names = es
    ? [['Calculadora', 8], ['Bloc de notas', 5], ['Paint', 3], ['PowerShell', 4], ['Explorador de archivos', 2], ['Información del sistema', 1]]
    : [['Calculator', 8], ['Notepad', 5], ['Paint', 3], ['PowerShell', 4], ['File Explorer', 2], ['System Info', 1]];
  const paths = [
    'C:\\Windows\\System32\\calc.exe',
    'C:\\Windows\\System32\\notepad.exe',
    'C:\\Windows\\system32\\mspaint.exe',
    'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe',
    'C:\\Windows\\explorer.exe',
    'C:\\Windows\\System32\\msinfo32.exe',
  ];
  const now = Date.now();
  const items = [];
  names.forEach(([name, count], appIndex) => {
    for (let k = 0; k < count; k++) {
      items.push({
        id: `hist-${appIndex}-${k}`,
        name,
        path: paths[appIndex],
        type: 'app',
        timestamp: now - (appIndex * 7 + k * 3) * 60_000,
      });
    }
  });
  return items;
}

async function captureLang(lang, outDir, manifest, webpOut) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), `cyberlauncher-shots-${lang}-`));
  let app;

  try {
    const env = { ...process.env, CYBERLAUNCHER_USER_DATA_DIR: dataDir };
    delete env.ELECTRON_RUN_AS_NODE;

    app = await electron.launch({
      args: [path.resolve(import.meta.dirname, '..')],
      env,
    });

    let page = await waitForMainWindow(app);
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
    // Seed launch history and per-app usage, then reload, so the most-used
    // and most-recent panels show real entries; a fresh profile would show
    // empty placeholders. Most-used ranks apps by `usage`, most-recent by the
    // deduplicated history entries.
    await page.evaluate((items) => {
      localStorage.setItem('cyber_launch_history', JSON.stringify(items));
    }, seedHistoryFor(lang));

    // Most-used ranks apps by the usage stored in the native config, and the
    // main process keeps that config in memory: patching the file under a
    // running app gets overwritten on the next save. Close the app, patch the
    // file on disk, then relaunch so the boot read carries the seeded usage.
    await app.close();
    app = null;
    const usageCounts = [9, 6, 4, 3, 2, 1];
    const configPath = path.join(dataDir, 'cyber-launcher-config.json');
    try {
      const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      const holder = Array.isArray(cfg.apps) ? cfg : (cfg.settings && Array.isArray(cfg.settings.apps) ? cfg.settings : null);
      if (holder) {
        holder.apps.forEach((app, index) => {
          if (index < usageCounts.length) app.usage = usageCounts[index];
        });
        fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2), 'utf8');
      }
    } catch { /* keep defaults if the config is unreadable */ }
    app = await electron.launch({
      args: [path.resolve(import.meta.dirname, '..')],
      env,
    });
    page = await waitForMainWindow(app);
    await configureBounds(app, 1280, 800);
    await page.locator('[data-app-card="true"]').first().waitFor({ state: 'visible', timeout: 10000 });
    await page.waitForTimeout(450);
    // The featured composition must show the categories sidebar, shortcut
    // cards, populated recents and most-used panels and the taskbar floor.
    await assertScene(
      page,
      () => {
        const categories = document.querySelector('[data-categories-scroll="true"]');
        const cards = document.querySelectorAll('[data-app-card="true"]').length;
        const recentsBox = document.querySelector('[class~="group/recents"]');
        const mostusedBox = document.querySelector('[class~="group/mostused"]');
        const floor = document.querySelector('[data-cyberbot-floor]');
        const recents = document.querySelectorAll('[class~="group/recents"] button[data-access-marquee-card="true"]').length;
        const mostused = document.querySelectorAll('[class~="group/mostused"] button[data-access-marquee-card="true"]').length;
        if (!categories) return { ok: false, why: 'the categories sidebar is missing' };
        if (cards < 1) return { ok: false, why: 'no shortcut card is rendered' };
        if (!recentsBox || !mostusedBox) return { ok: false, why: 'the recents or most-used panel is missing' };
        if (recents < 1) return { ok: false, why: 'the most-recent panel is empty' };
        if (mostused < 1) return { ok: false, why: 'the most-used panel is empty' };
        if (!floor) return { ok: false, why: 'the taskbar floor is missing' };
        return { ok: true };
      },
      'launcher scene',
    );
    await capture(page, outDir, `launcher-${lang}.png`, { lang, view: 'launcher' }, manifest);

    // 2. Secondary gallery views: Cyber Terminal and the system/storage HUDs,
    // driven through the app's own controls (hotkey and header badges).
    const locale = JSON.parse(
      fs.readFileSync(path.join(import.meta.dirname, '..', 'shared', 'i18n', 'locales', `${lang}.json`), 'utf8'),
    );
    // The CyberBot speech bubble types a marquee message; dismiss it before
    // capturing so the gallery never shows a half-typed sentence. Its close
    // button has its own label, distinct from the HUD drawer's.
    const dismissToast = async () => {
      const close = page.locator(`button[aria-label="${locale.cyberbot_close_message}"]`).first();
      if (await close.isVisible().catch(() => false)) await close.click();
      await page.waitForTimeout(250);
    };

    await page.keyboard.press('Control+j');
    await page.waitForSelector('[data-cyber-terminal]', { state: 'visible', timeout: 8000 });
    await page.waitForTimeout(600);
    // Run real commands so the terminal shows output, not a bare prompt, and
    // keep everything neutral: `cd C:\` moves the cwd chip off the capture
    // machine's home path, and the ISO date format avoids leaking the system
    // locale into the other language's capture (SUITE-CAPTURES).
    await page.locator('[data-cyber-terminal]').click();
    // Move off the home path first, then Clear-Host so no prompt line exposes
    // the capture machine's profile path (SUITE-CAPTURES).
    await page.keyboard.type('cd C:\\');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    await page.keyboard.type('Clear-Host');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    await page.keyboard.type('Get-Date -Format "yyyy-MM-dd HH:mm"; 1..3 | ForEach-Object { "step {0} ok" -f $_ }');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(900);
    await dismissToast();
    await capture(page, outDir, `terminal-${lang}.png`, { lang, view: 'terminal' }, manifest);
    // The close hotkey is captured inside the container, so refocus it after
    // the bubble dismissal moved focus to the close button.
    await page.locator('[data-cyber-terminal]').click();
    await page.keyboard.press('Control+j');
    await page.waitForSelector('[data-cyber-terminal]', { state: 'hidden', timeout: 5000 }).catch(() => {});

    for (const [badge, title, filename] of [
      [locale.hud_system, locale.hud_system_title, `system-${lang}.png`],
      [locale.hud_storage, locale.hud_storage_title, `storage-${lang}.png`],
    ]) {
      await page.locator(`button[aria-label="${badge}"]`).first().click();
      await page.getByText(title, { exact: true }).first().waitFor({ state: 'visible', timeout: 8000 });
      await page.waitForTimeout(600);
      await dismissToast();
      await capture(page, outDir, filename, { lang, view: filename.split('-')[0] }, manifest);
      // Close the drawer through its own header button; the HUDs have no
      // scrim, and the bubble close shares the tooltip label only nowhere.
      await page
        .locator(`div.fixed.right-0 button[aria-label="${locale.tooltip_close}"]`)
        .first()
        .click();
      await page.waitForTimeout(400);
    }

    if (webpOut) {
      await exportWebsiteWebp(outDir, webpOut, lang, 'main', `launcher-${lang}.png`);
      await exportWebsiteWebp(outDir, webpOut, lang, 'terminal', `terminal-${lang}.png`);
      await exportWebsiteWebp(outDir, webpOut, lang, 'system', `system-${lang}.png`);
      await exportWebsiteWebp(outDir, webpOut, lang, 'storage', `storage-${lang}.png`);
    }

    // 3. Settings -> General and Appearance.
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
  const webpOut = opts.webp ? path.resolve(process.cwd(), opts.webp) : null;
  for (const lang of opts.langs) {
    await captureLang(lang, outDir, manifest, webpOut);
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
