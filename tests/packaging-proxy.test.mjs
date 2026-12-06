import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

test('builder Electron downloads use the maintained proxy, respect NO_PROXY and reject bad checksums', { timeout: 30000 }, async () => {
  const require = createRequire(import.meta.url);
  const builderRequire = createRequire(require.resolve('app-builder-lib/package.json'));
  const getRequire = createRequire(builderRequire.resolve('@electron/get/package.json'));
  const originalRequest = http.request;
  const originalAgent = http.globalAgent;
  const payload = Buffer.from('Local Electron download fixture, never executed.');
  const filename = 'electron-v25.0.0-win32-x64.zip';
  let corrupt = false;
  let proxyHits = 0;
  const respond = (req, res) => {
    res.setHeader('Connection', 'close');
    res.end(req.url.endsWith('SHASUMS256.txt')
      ? `${corrupt ? '0'.repeat(64) : createHash('sha256').update(payload).digest('hex')} *${filename}\n`
      : payload);
  };
  const target = http.createServer(respond);
  // Public test-only key/certificate; never used by the app or a real service.
  const cert = await fs.readFile(new URL('./fixtures/proxy/localhost-cert.pem', import.meta.url));
  const secureTarget = https.createServer({ cert, key: await fs.readFile(new URL('./fixtures/proxy/localhost-key.pem', import.meta.url)) }, respond);
  const sockets = new Set();
  const proxy = http.createServer((req, res) => {
    proxyHits++;
    const forward = originalRequest(new URL(req.url), { agent: originalAgent }, response => {
      res.writeHead(response.statusCode, response.headers);
      response.pipe(res);
    });
    forward.on('error', error => res.destroy(error));
    req.pipe(forward);
  });
  proxy.on('connect', (req, client, head) => {
    proxyHits++;
    const address = new URL(`http://${req.url}`);
    const upstream = net.connect(Number(address.port), address.hostname, () => {
      client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      if (head.length) upstream.write(head);
      client.pipe(upstream).pipe(client);
    });
    for (const socket of [client, upstream]) {
      sockets.add(socket);
      socket.on('close', () => sockets.delete(socket));
      socket.on('error', () => { client.destroy(); upstream.destroy(); });
    }
  });
  const listen = server => new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const close = server => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'launcher-proxy-test-'));
  const previous = { ...process.env };
  try {
    await listen(target);
    await listen(proxy);
    await listen(secureTarget);
    // Inherited proxy settings from the host must not bypass the local test
    // proxy; this test owns the whole proxy configuration for its duration.
    for (const name of Object.keys(process.env)) {
      if (/^(GLOBAL_AGENT_|ELECTRON_|npm_config_electron_|NPM_CONFIG_ELECTRON_)/i.test(name) ||
          /^(https?_proxy|no_proxy|all_proxy|npm_config_(https?_)?proxy)$/i.test(name)) {
        delete process.env[name];
      }
    }
    process.env.GLOBAL_AGENT_HTTP_PROXY = `http://127.0.0.1:${proxy.address().port}`;
    process.env.GLOBAL_AGENT_FORCE_GLOBAL_AGENT = 'true';
    process.env.ELECTRON_GET_USE_PROXY = '1';
    process.env.ELECTRON_GET_NO_PROGRESS = '1';
    delete process.env.NODE_TLS_REJECT_UNAUTHORIZED;
    const { downloadArtifact } = builderRequire('@electron/get');
    assert.ok(global.GLOBAL_AGENT, 'get must actually bootstrap the proxy');
    const { parseBoolean } = getRequire('global-agent/dist/utilities/parseBoolean');
    for (const value of ['true', ' t ', 'YES', 'y', 'on', '1', true, 1]) assert.equal(parseBoolean(value), true);
    for (const value of ['false', '0', '', 'off', false, 0, undefined, null, 2]) assert.equal(parseBoolean(value), false);
    const options = {
      version: 'v25.0.0', artifactName: 'electron', platform: 'win32', arch: 'x64',
      cacheRoot: path.join(root, 'cache'), tempDirectory: root, force: true,
      downloadOptions: { quiet: true, retry: 0 },
      mirrorOptions: { mirror: `http://127.0.0.1:${target.address().port}/`, customDir: 'v25.0.0' },
    };
    assert.deepEqual(await fs.readFile(await downloadArtifact(options)), payload);
    assert.ok(proxyHits >= 2, 'artifact and checksum must traverse the proxy');
    const throughProxy = proxyHits;
    global.GLOBAL_AGENT.NO_PROXY = '127.0.0.1';
    assert.deepEqual(await fs.readFile(await downloadArtifact(options)), payload);
    assert.equal(proxyHits, throughProxy, 'NO_PROXY must bypass the proxy');
    corrupt = true;
    await assert.rejects(downloadArtifact(options), /checksum|mismatch/i);
    corrupt = false;
    global.GLOBAL_AGENT.NO_PROXY = '';
    const secureOptions = { ...options, mirrorOptions: { ...options.mirrorOptions, mirror: `https://127.0.0.1:${secureTarget.address().port}/` } };
    await assert.rejects(downloadArtifact(secureOptions), /self.signed|certificate/i);
    const beforeTls = proxyHits;
    assert.deepEqual(await fs.readFile(await downloadArtifact({ ...secureOptions, downloadOptions: { ...options.downloadOptions, https: { certificateAuthority: cert } } })), payload);
    assert.ok(proxyHits >= beforeTls + 2, 'HTTPS artifact and checksum must traverse CONNECT');
  } finally {
    process.env = previous;
    for (const socket of sockets) socket.destroy();
    await Promise.all([close(target), close(proxy), close(secureTarget)]);
    await fs.rm(root, { recursive: true, force: true });
  }
});
