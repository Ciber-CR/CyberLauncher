import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import { extractUwpIcon, lookupUwpManifestIcon, runWindowsPowerShell, UWP_ICON_SCRIPT } from '../electron/uwp-icon';
import { applyRefreshedIcons } from '../src/iconRefresh';
import { createConfigPersistence } from '../electron/config-persistence';

const windows = { skip: process.platform !== 'win32' };
const bytes = Buffer.alloc(256, 42);
const family = 'Fixture.Family_1234567890123';
const aumid = `${family}!App`;
const mockPackages = 'function Get-AppxPackage { [CmdletBinding()] param() @($request.packages) }\n';
function fixture(t: TestContext) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'launcher-uwp-icon-test-'));
  const pkg = path.join(root, "Café O'Brien [package]");
  fs.mkdirSync(path.join(pkg, 'Assets'), { recursive: true });
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return { root, pkg, packages: [{ PackageFamilyName: family, InstallLocation: pkg }] };
}
function manifest(pkg: string, attributes = 'Square44x44Logo="Assets/Logo.png"', namespace = 'http://schemas.microsoft.com/appx/manifest/uap/windows10') {
  const visual = namespace ? `u:VisualElements xmlns:u="${namespace}"` : 'VisualElements xmlns=""';
  fs.writeFileSync(path.join(pkg, 'AppxManifest.xml'), `<Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10"><Applications><Application Id="Other"><${visual} Square44x44Logo="Assets/Other.png"/></Application><Application Id="App"><${visual} ${attributes}/></Application></Applications></Package>`);
}
async function lookup(packages: unknown[], id = aumid) {
  // Real PowerShell startup can exceed the production timeout on a loaded machine.
  return JSON.parse(await runWindowsPowerShell(mockPackages + UWP_ICON_SCRIPT, { aumid: id, packages }, 60000));
}

test('missing packages are a successful negative lookup, not a PowerShell failure', windows, async () => {
  assert.deepEqual(await lookup([]), { status: 'missing', reason: 'package-not-found' });
  assert.deepEqual(await lookupUwpManifestIcon('CyberLauncher.NotInstalled_1234567890123!App', 60000), { status: 'missing', reason: 'package-not-found' });
});

test('manifest parsing selects the exact application and best qualified asset in literal Unicode paths', windows, async t => {
  const { pkg, packages } = fixture(t);
  manifest(pkg);
  for (const name of ['Logo.scale-100.png', 'Logo.scale-200.png', 'Logo.targetsize-48.png', 'Logo.targetsize-256_altform-unplated.png', 'LogoOther.targetsize-256.png', 'Other.png']) {
    fs.writeFileSync(path.join(pkg, 'Assets', name), bytes);
  }
  const result = await lookup(packages);
  assert.equal(result.status, 'found');
  assert.equal(fs.realpathSync.native(result.path), fs.realpathSync.native(path.join(pkg, 'Assets', 'Logo.targetsize-256_altform-unplated.png')));
  assert.deepEqual(fs.readFileSync(result.path), bytes);
});

test('alternate VisualElements namespaces and later logo attributes remain usable', windows, async t => {
  const { pkg, packages } = fixture(t);
  for (const namespace of ['http://schemas.microsoft.com/appx/manifest/uap/windows10/3', 'http://schemas.microsoft.com/appx/2010/manifest', '']) {
    manifest(pkg, 'Square44x44Logo="Assets/Missing.png" Square150x150Logo="Assets/Logo.png"', namespace);
    fs.writeFileSync(path.join(pkg, 'Assets', 'Logo.png'), bytes);
    assert.equal((await lookup(packages)).status, 'found');
  }
});

test('missing application, visual elements and assets have distinct negative outcomes', windows, async t => {
  const { pkg, packages } = fixture(t);
  manifest(pkg);
  assert.deepEqual(await lookup(packages, `${family}!Unknown`), { status: 'missing', reason: 'application-not-found' });
  assert.deepEqual(await lookup(packages), { status: 'missing', reason: 'asset-not-found' });
  fs.writeFileSync(path.join(pkg, 'AppxManifest.xml'), '<Package><Applications><Application Id="App"/></Applications></Package>');
  assert.deepEqual(await lookup(packages), { status: 'missing', reason: 'visuals-not-found' });
});

test('package query failures and malformed manifests retain diagnostic errors', windows, async t => {
  const { pkg, packages } = fixture(t);
  await assert.rejects(runWindowsPowerShell("function Get-AppxPackage { throw 'fixture access denied' }\n" + UWP_ICON_SCRIPT, { aumid }), /fixture access denied/);
  fs.writeFileSync(path.join(pkg, 'AppxManifest.xml'), '<Package><broken>');
  await assert.rejects(lookup(packages), /Windows PowerShell failed/);
});

test('manifest traversal and external XML entities are rejected', windows, async t => {
  const { pkg, packages, root } = fixture(t);
  fs.writeFileSync(path.join(root, 'outside.png'), bytes);
  manifest(pkg, 'Square44x44Logo="../outside.png"');
  await assert.rejects(lookup(packages), /escapes its package/);
  manifest(pkg, 'Square44x44Logo="C:/outside.png"');
  await assert.rejects(lookup(packages), /package-relative/);
  fs.writeFileSync(path.join(pkg, 'AppxManifest.xml'), '<!DOCTYPE Package [<!ENTITY external SYSTEM "file:///not-allowed">]><Package>&external;</Package>');
  await assert.rejects(lookup(packages), /Windows PowerShell failed/);
  assert.deepEqual(fs.readFileSync(path.join(root, 'outside.png')), bytes);
});

test('AUMID quotes and shell metacharacters stay literal data and cannot execute commands', windows, async t => {
  const { root, pkg, packages } = fixture(t);
  manifest(pkg);
  const marker = path.join(root, 'must-not-exist.txt');
  const hostile = `${family}!App']; [IO.File]::WriteAllText('${marker}','injected'); #`;
  assert.deepEqual(await lookup(packages, hostile), { status: 'missing', reason: 'application-not-found' });
  assert.equal(fs.existsSync(marker), false);
});

test('PowerShell timeouts are reported rather than converted into missing icons', windows, async () => {
  await assert.rejects(runWindowsPowerShell('Start-Sleep -Seconds 10', {}, 100), /timeout/);
});

test('a missing manifest icon uses the exact Shell AUMID without warning or modifying the request', async () => {
  const calls: unknown[] = [];
  const warnings: unknown[] = [];
  const result = await extractUwpIcon(aumid, async target => { calls.push(target); return bytes; }, {
    lookup: async () => ({ status: 'missing', reason: 'package-not-found' }), warn: (...args) => warnings.push(args),
  });
  assert.deepEqual(result, bytes);
  assert.deepEqual(calls, [`shell:AppsFolder\\${aumid}`]);
  assert.deepEqual(warnings, []);
});

test('real lookup and asset read errors remain visible and still allow Shell recovery', async () => {
  for (const lookup of [async () => { throw new Error('fixture access denied'); }, async () => ({ status: 'found' as const, path: path.join(os.tmpdir(), 'launcher-no-such-icon', 'missing.png') })]) {
    const warnings: unknown[] = [];
    assert.deepEqual(await extractUwpIcon(aumid, async () => bytes, { lookup, warn: (...args) => warnings.push(args) }), bytes);
    assert.equal(warnings.length, 1);
    assert.match(String(warnings[0]), /lookup failed/);
  }
});

test('a complete miss retains the old icon, shortcut identity and all customized data after persistence and reopen', async t => {
  const { root } = fixture(t);
  const config = {
    apps: [{ id: 1, name: 'Mi acceso 日本語', path: aumid, iconPath: 'custom-existing.png', args: '--custom', category: 'Personal', runAsAdmin: true, launches: 27 }],
    categories: [{ id: 'custom', name: 'Personal', userRenamed: true }], favoriteIds: [1], taskbarAppIds: [1], language: 'pt',
  };
  const original = structuredClone(config);
  const misses: unknown[] = [];
  assert.equal(await extractUwpIcon(aumid, async () => null, {
    lookup: async () => ({ status: 'missing', reason: 'package-not-found' }), missing: (...args) => misses.push(args),
  }), null);
  assert.equal(misses.length, 1);
  const file = path.join(root, 'config.json');
  await createConfigPersistence(file).save({ ...config, apps: applyRefreshedIcons(config.apps, { 1: '', 999: 'unknown.png' }) });
  assert.deepEqual(await createConfigPersistence(file).read(), original);
  assert.deepEqual(config, original);
});

test('successful refresh changes only iconPath; failed and unrelated shortcuts preserve object identity', () => {
  const apps = [{ id: 1, name: 'First', path: aumid, iconPath: 'old.png', custom: { keep: true } }, { id: 2, name: 'Second', path: 'Missing!App', iconPath: 'keep.png', custom: { keep: true } }];
  const before = structuredClone(apps);
  const result = applyRefreshedIcons(apps, { 1: 'new.png', 2: '', 999: 'irrelevant.png' });
  assert.deepEqual(result[0], { ...before[0], iconPath: 'new.png' });
  assert.equal(result[1], apps[1]);
  assert.deepEqual(apps, before);
});

test('manifest bytes are read without touching the original package asset', async t => {
  const { root } = fixture(t);
  const file = path.join(root, 'icon.png');
  fs.writeFileSync(file, bytes);
  const result = await extractUwpIcon(aumid, async () => { throw new Error('Shell must not run'); }, { lookup: async () => ({ status: 'found', path: file }) });
  assert.deepEqual(result, bytes);
  assert.deepEqual(fs.readFileSync(file), bytes);
});
