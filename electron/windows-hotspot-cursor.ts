import { spawn } from 'node:child_process';
import type { EventEmitter } from 'node:events';
import { createInterface } from 'node:readline';
import type { Readable, Writable } from 'node:stream';

export type WindowsHotspotSample = { x: number; y: number; fullscreen: boolean | null };

interface CursorProcess extends EventEmitter {
  stdin: Writable;
  stdout: Readable;
  stderr: Readable;
  kill(): boolean;
}
interface CursorRuntime {
  startProcess(executable: string): CursorProcess;
  now(): number;
  setTimer(callback: () => void, delay: number): unknown;
  clearTimer(timer: unknown): void;
}

const STARTUP_TIMEOUT_MS = 2000;
const RESPONSE_TIMEOUT_MS = 300;
const MAX_SAMPLE_AGE_MS = 250;
const validCoordinate = (value: string) => Number.isInteger(Number(value)) && Number(value) >= -2147483648 && Number(value) <= 2147483647;

/** Transport startup allowance never extends the UAC fix's sample freshness limit. */
export function createWindowsHotspotCursor(exePath: string, reportFailure: (reason: string) => void, overrides: Partial<CursorRuntime> = {}) {
  const runtime: CursorRuntime = {
    startProcess: executable => spawn(executable, ['--hotspot-cursor'], { windowsHide: true }),
    now: () => performance.now(),
    setTimer: (callback, delay) => setTimeout(callback, delay),
    clearTimer: timer => clearTimeout(timer as ReturnType<typeof setTimeout>),
    ...overrides,
  };
  type Connection = { child: CursorProcess; lines: ReturnType<typeof createInterface>; ready: boolean; closed: boolean };
  let connection: Connection | null = null;
  let pending: { owner: Connection; started: number; timer: unknown; resolve: (sample: WindowsHotspotSample | null) => void } | null = null;
  const retiring = new Set<CursorProcess>();
  let retryAfter = 0;
  let failures = 0;

  function settle(sample: WindowsHotspotSample | null) {
    const request = pending;
    pending = null;
    if (!request) return;
    runtime.clearTimer(request.timer);
    request.resolve(sample);
  }

  function stop() {
    const current = connection;
    connection = null;
    settle(null);
    if (!current) return;
    current.lines.close();
    if (!current.closed) {
      retiring.add(current.child);
      current.child.kill();
    }
  }

  function backoff(reason: string) {
    failures = Math.min(failures + 1, 5);
    retryAfter = runtime.now() + Math.min(500 * 2 ** (failures - 1), 5000);
    reportFailure(reason);
  }

  function fail(current: Connection, reason: string) {
    if (connection !== current) return;
    stop();
    backoff(reason);
  }

  function start(): Connection {
    const child = runtime.startProcess(exePath);
    child.stderr.resume();
    const lines = createInterface({ input: child.stdout });
    const current: Connection = { child, lines, ready: false, closed: false };
    child.on('error', error => fail(current, error.message));
    child.stdin.on('error', error => fail(current, error.message));
    lines.on('error', error => fail(current, error.message));
    child.stderr.on('error', error => fail(current, error.message));
    child.once('close', code => {
      current.closed = true;
      retiring.delete(child);
      fail(current, `exit ${code}`);
    });
    lines.on('line', line => {
      if (connection !== current || pending?.owner !== current) return;
      let sample: WindowsHotspotSample | null = null;
      if (line !== 'unavailable') {
        const match = /^(-?\d+) (-?\d+) (0|1|-)$/u.exec(line);
        if (!match || !validCoordinate(match[1]) || !validCoordinate(match[2])) {
          fail(current, 'invalid cursor sample');
          return;
        }
        sample = { x: Number(match[1]), y: Number(match[2]), fullscreen: match[3] === '-' ? null : match[3] === '1' };
      }
      current.ready = true;
      failures = 0;
      retryAfter = 0;
      const age = runtime.now() - pending.started;
      settle(age >= 0 && age <= MAX_SAMPLE_AGE_MS ? sample : null);
    });
    return current;
  }

  function read(checkFullscreen: boolean): Promise<WindowsHotspotSample | null> {
    if (pending || retiring.size || runtime.now() < retryAfter) return Promise.resolve(null);
    try { connection ??= start(); }
    catch (error) {
      backoff(error instanceof Error ? error.message : String(error));
      return Promise.resolve(null);
    }
    const current = connection;
    return new Promise(resolve => {
      pending = { owner: current, started: runtime.now(), timer: null, resolve };
      pending.timer = runtime.setTimer(() => fail(current, current.ready ? 'cursor sample timed out' : 'cursor helper startup timed out'),
        current.ready ? RESPONSE_TIMEOUT_MS : STARTUP_TIMEOUT_MS);
      try { current.child.stdin.write(checkFullscreen ? 'fullscreen\n' : 'cursor\n'); }
      catch (error) { fail(current, error instanceof Error ? error.message : String(error)); }
    });
  }

  return { read, stop };
}
