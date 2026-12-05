import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

const tails = new Map<string, Promise<void>>();
const retryDelays = [20, 40, 80, 160, 200, 200, 200];
const transient = (error: unknown) => ['EPERM', 'EACCES', 'EBUSY'].includes((error as NodeJS.ErrnoException)?.code || '');
const temporaryPath = (target: string) => `${target}.tmp-${process.pid}-${crypto.randomBytes(12).toString('hex')}`;

/** Queue the complete read/modify/replace transaction, including lock retries. */
export function updateFileAtomic(targetPath: string, transform: (current: string | null) => string | null): Promise<void> {
  const target = path.resolve(targetPath);
  const key = process.platform === 'win32' ? target.toLowerCase() : target;
  const operation = (tails.get(key) || Promise.resolve()).then(async () => {
    let current: string | null;
    try { current = await fs.promises.readFile(target, 'utf8'); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      current = null;
    }
    const content = transform(current);
    if (content === null) return;
    await fs.promises.mkdir(path.dirname(target), { recursive: true });
    const temporary = temporaryPath(target);
    try {
      await fs.promises.writeFile(temporary, content, { encoding: 'utf8', flag: 'wx' });
      for (let attempt = 0; ; attempt++) {
        try { await fs.promises.rename(temporary, target); break; }
        catch (error) {
          if (!transient(error) || attempt >= retryDelays.length) throw error;
          await delay(retryDelays[attempt]);
        }
      }
    } finally {
      // Never unlink the destination to work around Windows sharing violations.
      await fs.promises.rm(temporary, { force: true });
    }
  });
  const tail = operation.then(() => {}, () => {});
  tails.set(key, tail);
  void tail.then(() => { if (tails.get(key) === tail) tails.delete(key); });
  return operation;
}

export function writeFileAtomic(target: string, content: string): Promise<void> {
  return updateFileAtomic(target, () => content);
}

/** Used for standalone backup/icon files; configuration uses queued transactions. */
export function writeBufferAtomicSync(target: string, content: Buffer | string, encoding?: BufferEncoding): void {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const temporary = temporaryPath(target);
  try {
    fs.writeFileSync(temporary, content, { encoding, flag: 'wx' });
    for (let attempt = 0; ; attempt++) {
      try { fs.renameSync(temporary, target); break; }
      catch (error) {
        if (!transient(error) || attempt >= retryDelays.length) throw error;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, retryDelays[attempt]);
      }
    }
  } finally {
    fs.rmSync(temporary, { force: true });
  }
}

export function writeFileAtomicSync(target: string, content: string): void {
  writeBufferAtomicSync(target, content, 'utf8');
}
