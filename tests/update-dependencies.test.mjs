import test from 'node:test';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { checkUpdaterCache } from '../scripts/lib/updater-cache-checks.mjs';

test('updater keeps Lodash equality and validates real cached metadata and payloads', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'launcher-updater-test-'));
  try { await checkUpdaterCache(createRequire(import.meta.url), root); }
  finally { await fs.rm(root, { recursive: true, force: true }); }
});
