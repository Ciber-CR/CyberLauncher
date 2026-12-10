import assert from 'node:assert/strict';
import { test } from 'node:test';
import React, { act, useRef } from 'react';
import { Window } from 'happy-dom';
import { useCyberBotReturnGesture } from '../src/components/companion/approved/useCyberBotReturnGesture';
import type { CyberBotReturnGesture } from '../src/components/companion/cyberBotReturn';

test('a recreated signal with the same id does not restart the return opportunity', async () => {
  const win = new Window({ url: 'http://localhost' });
  const globals = ['window', 'document', 'navigator', 'HTMLElement', 'Node', 'Event', 'IS_REACT_ACT_ENVIRONMENT'];
  const previous = globals.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
  for (const key of globals) {
    const value = key === 'IS_REACT_ACT_ENVIRONMENT' ? true : (win as any)[key];
    Object.defineProperty(globalThis, key, { value, writable: true, configurable: true });
  }
  const doc = win.document as unknown as Document;
  const host = doc.createElement('div');
  doc.body.append(host);
  const { createRoot } = await import('react-dom/client');
  const root = createRoot(host);

  // Count only the 2200ms opportunity timers the hook schedules.
  const delays: number[] = [];
  const originalSetTimeout = win.setTimeout.bind(win);
  win.setTimeout = ((fn: () => void, delay?: number, ...args: unknown[]) => {
    delays.push(delay ?? 0);
    return originalSetTimeout(fn, delay, ...args);
  }) as typeof win.setTimeout;
  const opportunities = () => delays.filter(delay => delay === 2200).length;

  function Harness({ signal }: { signal?: CyberBotReturnGesture }) {
    const rootRef = useRef<HTMLDivElement>(null);
    useCyberBotReturnGesture(rootRef, signal, true, false, false);
    return <div ref={rootRef} />;
  }
  const gesture = (id: number): CyberBotReturnGesture => ({ id, kind: 'scan' });

  try {
    await act(async () => root.render(React.createElement(Harness, { signal: gesture(1) })));
    assert.equal(opportunities(), 1);
    // The parent may recreate the object every render; the id is the identity.
    await act(async () => root.render(React.createElement(Harness, { signal: gesture(1) })));
    assert.equal(opportunities(), 1, 'a new object with the same id must not restart the opportunity');
    await act(async () => root.render(React.createElement(Harness, { signal: gesture(2) })));
    assert.equal(opportunities(), 2, 'a new id must start a new opportunity');
  } finally {
    await act(async () => root.unmount());
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete (globalThis as any)[key];
    }
    win.close();
  }
});
