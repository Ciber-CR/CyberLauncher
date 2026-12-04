import assert from 'node:assert/strict';
import { test } from 'node:test';
import { electronDevServerUrl } from '../scripts/dev-server-url.mjs';

test('Electron uses the IPv4 Vite listener even when localhost resolves to another IPv6 service', () => {
  assert.equal(electronDevServerUrl('http://localhost:3000/'), 'http://127.0.0.1:3000/');
  assert.equal(electronDevServerUrl('http://localhost:3001/base/?review=1'), 'http://127.0.0.1:3001/base/?review=1');
  assert.equal(electronDevServerUrl('http://127.0.0.1:3002/'), 'http://127.0.0.1:3002/');
  assert.equal(electronDevServerUrl('https://[::1]:3003/'), 'https://[::1]:3003/');
  assert.throws(() => electronDevServerUrl(undefined), /did not provide/);
  assert.throws(() => electronDevServerUrl('invalid URL'));
});

test('the development watcher keeps source files but excludes Windows installer output', async t => {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const { createServer, resolveConfig } = await import('vite');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cyberlauncher-dev-watch-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, 'src'));
  fs.mkdirSync(path.join(dir, 'release/win-unpacked'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src/main.ts'), 'export {};');
  fs.writeFileSync(path.join(dir, 'release/win-unpacked/electron.exe'), 'fixture');
  const config = await resolveConfig({ logLevel: 'silent' }, 'serve');
  // Load real watch options, but omit Electron plugins and use middleware mode: no GUI or port.
  const server = await createServer({ configFile: false, root: dir, logLevel: 'silent', plugins: [],
    optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false, watch: config.server.watch } });
  t.after(() => server.close());
  const watched = () => Object.keys(server.watcher.getWatched()).map(p => p.split(path.sep).join('/'));
  // Vite adds several watch batches; the first ready event can precede the root's child scan.
  const deadline = Date.now() + 10000;
  while (!watched().some(p => p.endsWith('/src')) && Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  assert.ok(watched().some(p => p.endsWith('/src')), 'Application source must still be watched');
  assert.equal(watched().some(p => p.includes('/release')), false, 'Packaging executables must never be watched');
});
