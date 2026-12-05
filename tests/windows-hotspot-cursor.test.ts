import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { EventEmitter } from 'node:events';
import { PassThrough, Writable } from 'node:stream';
import { createWindowsHotspotCursor } from '../electron/windows-hotspot-cursor';
import { HotspotGesture } from '../electron/hotspot-gesture';

class FixtureProcess extends EventEmitter {
  stdout = new PassThrough();
  stderr = new PassThrough();
  requests: string[] = [];
  stdin = new Writable({ write: (chunk, _encoding, done) => { this.requests.push(chunk.toString()); done(); } });
  kills = 0;
  closeOnKill = true;
  kill() { this.kills++; if (this.closeOnKill) this.emit('close', null); return true; }
  reply(line: string) { this.stdout.write(`${line}\n`); }
}

function harness() {
  let now = 0;
  let sequence = 0;
  const timers = new Map<number, { at: number; callback: () => void }>();
  const processes: FixtureProcess[] = [];
  const failures: string[] = [];
  const runtime = {
    startProcess: (_executable: string) => { const child = new FixtureProcess(); processes.push(child); return child; },
    now: () => now,
    setTimer: (callback: () => void, delay: number) => { const id = ++sequence; timers.set(id, { at: now + delay, callback }); return id; },
    clearTimer: (id: unknown) => { timers.delete(id as number); },
  };
  const cursor = createWindowsHotspotCursor('fixture.exe', reason => failures.push(reason), runtime);
  return {
    cursor, runtime, processes, failures, timers,
    advance(ms: number) {
      const target = now + ms;
      while (true) {
        const next = [...timers.entries()].filter(([, timer]) => timer.at <= target).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        now = next[1].at;
        timers.delete(next[0]);
        next[1].callback();
      }
      now = target;
    },
  };
}

test('startup grace keeps a slow process alive but never exposes a sample older than 250ms', async () => {
  const h = harness();
  const cold = h.cursor.read(false);
  h.advance(650);
  assert.deepEqual(h.failures, []);
  h.processes[0].reply('100 100 -');
  assert.equal(await cold, null);
  assert.equal(h.processes[0].kills, 0);
  const warm = h.cursor.read(true);
  h.processes[0].reply('-1920 -40 1');
  assert.deepEqual(await warm, { x: -1920, y: -40, fullscreen: true });
  assert.deepEqual(h.processes[0].requests, ['cursor\n', 'fullscreen\n']);
  assert.equal(h.timers.size, 0);
  h.cursor.stop();
});

test('sample freshness is preserved at the boundary independently of process startup allowance', async () => {
  for (const [age, accepted] of [[250, true], [251, false]] as const) {
    const h = harness();
    const read = h.cursor.read(false);
    h.advance(age);
    h.processes[0].reply('0 0 -');
    assert.deepEqual(await read, accepted ? { x: 0, y: 0, fullscreen: null } : null);
    assert.deepEqual(h.failures, []);
    h.cursor.stop();
  }
});

test('a hung startup is bounded and retries wait for both backoff and confirmed process closure', async () => {
  const h = harness();
  const read = h.cursor.read(false);
  const old = h.processes[0];
  old.closeOnKill = false;
  h.advance(1999);
  assert.deepEqual(h.failures, []);
  h.advance(1);
  assert.equal(await read, null);
  assert.deepEqual(h.failures, ['cursor helper startup timed out']);
  assert.equal(old.kills, 1);
  h.advance(500);
  assert.equal(await h.cursor.read(false), null);
  assert.equal(h.processes.length, 1, 'a retiring process must not accumulate replacements');
  old.emit('close', null);
  const retry = h.cursor.read(false);
  assert.equal(h.processes.length, 2);
  h.processes[1].reply('1 2 -');
  assert.deepEqual(await retry, { x: 1, y: 2, fullscreen: null });
  h.cursor.stop();
});

test('warm requests retain the 300ms deadline and successful recovery resets failure backoff', async () => {
  const h = harness();
  const first = h.cursor.read(false);
  h.processes[0].reply('1 2 -');
  await first;
  const hung = h.cursor.read(true);
  h.advance(300);
  assert.equal(await hung, null);
  assert.deepEqual(h.failures, ['cursor sample timed out']);
  h.advance(499);
  assert.equal(await h.cursor.read(false), null);
  assert.equal(h.processes.length, 1);
  h.advance(1);
  const retry = h.cursor.read(false);
  h.processes[1].reply('1 2 -');
  await retry;
  const again = h.cursor.read(false);
  h.advance(300);
  assert.equal(await again, null);
  h.advance(500);
  const resetRetry = h.cursor.read(false);
  assert.equal(h.processes.length, 3, 'a healthy response resets backoff to the first retry');
  h.processes[2].reply('1 2 -');
  await resetRetry;
  h.cursor.stop();
});

test('consecutive transport failures back off exponentially to 5s and report each failure only once', async () => {
  const h = harness();
  for (const [index, wait] of [500, 1000, 2000, 4000, 5000, 5000].entries()) {
    const read = h.cursor.read(false);
    const child = h.processes[index];
    child.emit('error', new Error('fixture launch failure'));
    child.emit('close', 1);
    child.stdin.emit('error', new Error('late pipe error'));
    assert.equal(await read, null);
    assert.equal(h.failures.length, index + 1);
    h.advance(wait - 1);
    assert.equal(await h.cursor.read(false), null);
    assert.equal(h.processes.length, index + 1);
    h.advance(1);
  }
  h.cursor.stop();
});

test('unavailable secure-desktop samples remain null without restarting a healthy helper', async () => {
  const h = harness();
  const gesture = new HotspotGesture();
  const outside = { key: '', isWithinExitZone: false };
  const corner = { key: '1:top-left', isWithinExitZone: true };
  gesture.observe(outside, 0, 150);
  gesture.observe(corner, 100, 150);
  for (let now = 200; now <= 600; now += 100) {
    const read = h.cursor.read(true);
    h.processes[0].reply('unavailable');
    assert.equal(await read, null);
    gesture.observe(null, now, 150);
    h.advance(100);
  }
  assert.equal(h.processes.length, 1);
  assert.deepEqual(h.failures, []);
  assert.equal(gesture.observe(corner, 700, 150), false);
  assert.equal(gesture.observe(corner, 900, 150), false);
  gesture.observe(outside, 1000, 150);
  assert.equal(gesture.observe(corner, 1100, 150), false);
  assert.equal(gesture.observe(corner, 1300, 150), true);
  h.cursor.stop();
});

test('a stale startup exit cannot arm the gesture after UAC or a sampling interruption', async () => {
  const h = harness();
  const gesture = new HotspotGesture();
  const corner = { key: '1:top-left', isWithinExitZone: true };
  const read = h.cursor.read(false);
  h.advance(650);
  h.processes[0].reply('100 100 -');
  assert.equal(await read, null);
  gesture.observe(null, 650, 0);
  const fresh = h.cursor.read(false);
  h.processes[0].reply('0 0 -');
  assert.ok(await fresh);
  assert.equal(gesture.observe(corner, 750, 0), false);
  assert.equal(gesture.observe(corner, 900, 0), false);
  gesture.observe({ key: '', isWithinExitZone: false }, 1000, 0);
  assert.equal(gesture.observe(corner, 1100, 0), true);
  h.cursor.stop();
});

test('late replies from a retired connection cannot satisfy a new request or provide a false exit', async () => {
  const h = harness();
  const oldRead = h.cursor.read(false);
  const old = h.processes[0];
  h.advance(2000);
  assert.equal(await oldRead, null);
  h.advance(500);
  const current = h.cursor.read(false);
  let resolved = false;
  void current.then(() => { resolved = true; });
  old.reply('100 100 -');
  await Promise.resolve();
  assert.equal(resolved, false);
  h.processes[1].reply('0 0 -');
  assert.deepEqual(await current, { x: 0, y: 0, fullscreen: null });
  h.cursor.stop();
});

test('invalid coordinates and unknown protocol flags fail closed', async () => {
  for (const line of ['invalid', '1 2 3', '1.5 2 -', '2147483648 2 -', '-2147483649 2 -', `${'9'.repeat(400)} 2 -`]) {
    const h = harness();
    const read = h.cursor.read(false);
    h.processes[0].reply(line);
    assert.equal(await read, null);
    assert.deepEqual(h.failures, ['invalid cursor sample']);
    assert.equal(h.processes[0].kills, 1);
    h.cursor.stop();
  }
});

test('only one request is pending and explicit stop cancels its timer without reporting a failure', async () => {
  const h = harness();
  const first = h.cursor.read(false);
  assert.equal(await h.cursor.read(true), null);
  assert.deepEqual(h.processes[0].requests, ['cursor\n']);
  h.cursor.stop();
  assert.equal(await first, null);
  h.advance(20000);
  assert.equal(h.timers.size, 0);
  assert.deepEqual(h.failures, []);
});

test('synchronous launch failures are bounded by the same retry policy', async () => {
  const h = harness();
  let attempts = 0;
  const cursor = createWindowsHotspotCursor('missing.exe', reason => h.failures.push(reason), { ...h.runtime, startProcess: () => { attempts++; throw new Error('fixture ENOENT'); } });
  assert.equal(await cursor.read(false), null);
  assert.equal(await cursor.read(false), null);
  assert.equal(attempts, 1);
  h.advance(500);
  assert.equal(await cursor.read(false), null);
  assert.equal(attempts, 2);
  cursor.stop();
});

test('pipe errors, stdout errors and unexpected process exit resolve pending reads instead of hanging', async () => {
  for (const source of ['stdin', 'stdout', 'stderr', 'exit']) {
    const h = harness();
    const read = h.cursor.read(false);
    const child = h.processes[0];
    if (source === 'exit') child.emit('close', 7);
    else child[source as 'stdin' | 'stdout' | 'stderr'].emit('error', new Error(`fixture ${source} failure`));
    assert.equal(await read, null);
    assert.equal(h.failures.length, 1);
    h.cursor.stop();
  }
});

test('a slow real helper startup is discarded as stale without killing a healthy transport', { skip: process.platform !== 'win32' }, async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'launcher-hotspot-startup-'));
  const executable = path.join(root, 'cursor-fixture.exe');
  const compiler = path.join(process.env.WINDIR || 'C:\\Windows', 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');
  const failures: string[] = [];
  const cursor = createWindowsHotspotCursor(executable, reason => failures.push(reason));
  try {
    execFileSync(compiler, ['/nologo', '/target:exe', `/out:${executable}`, path.resolve('tests/fixtures/HotspotCursorStartup.cs')], { windowsHide: true, stdio: 'pipe', timeout: 15000 });
    assert.equal(await cursor.read(false), null, 'a cold sample older than 250ms cannot arm a corner');
    assert.deepEqual(failures, [], 'cold startup must not be treated as a dead process');
    assert.deepEqual(await cursor.read(true), { x: 100, y: 100, fullscreen: false });
    assert.deepEqual(failures, []);
  } finally {
    cursor.stop();
    await fs.promises.rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
  }
});
