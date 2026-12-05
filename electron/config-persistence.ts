import { updateFileAtomic } from '../shared/atomicFile';

type Config = Record<string, any>;
function parse(raw: string | null): Config | null {
  if (raw === null) return null;
  const config = JSON.parse(raw);
  if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('Invalid persisted configuration');
  return config;
}

/** All native and renderer configuration writes share one transaction queue. */
export function createConfigPersistence(file: string) {
  let pending = 0;
  let quietUntil = 0;
  async function update(change: (current: Config | null) => Config | null): Promise<Config | null> {
    pending++;
    let saved: Config | null = null;
    try {
      await updateFileAtomic(file, raw => {
        saved = change(parse(raw));
        return saved === null ? null : JSON.stringify(saved, null, 2);
      });
      return saved;
    } finally {
      pending--;
      quietUntil = Date.now() + 350;
    }
  }
  return {
    get isBusy() { return pending > 0 || Date.now() < quietUntil; },
    update,
    save(snapshot: Config) {
      // Capture the request now, not when it eventually reaches the queue head.
      const captured = structuredClone(snapshot);
      return update(current => {
        const merged = { ...current, ...captured };
        // These fields are owned by native code; renderer snapshots can be stale.
        for (const key of ['hasSeenTrayPinTip', 'autoBackupLast']) {
          if (current && key in current) merged[key] = current[key];
        }
        return merged;
      });
    },
    async read() {
      let config: Config | null = null;
      await updateFileAtomic(file, raw => { config = parse(raw); return null; });
      return config;
    },
    // A valid explicit restore may replace even a corrupt existing config.
    async restore(raw: string) {
      const restored = parse(raw);
      if (!restored) throw new Error('Invalid restored configuration');
      pending++;
      try { await updateFileAtomic(file, () => JSON.stringify(restored, null, 2)); }
      finally { pending--; quietUntil = Date.now() + 350; }
    },
  };
}
