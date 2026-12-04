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
