import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { CyberBotReturnGesture, CyberBotReturnKind } from '../cyberBotReturn';

export function useCyberBotReturnGesture(
  root: RefObject<HTMLDivElement | null>, signal: CyberBotReturnGesture | undefined,
  ready: boolean, blocked: boolean, reducedMotion: boolean,
) {
  const [pending, setPending] = useState<CyberBotReturnGesture | null>(null);
  const [reaction, setReaction] = useState<CyberBotReturnKind | null>(null);
  const signalRef = useRef(signal);
  signalRef.current = signal;
  // Each signal has one short opportunity. Never replay after a drag, alert or hidden window.
  // Keyed by id on purpose: a new object with the same id must not restart the opportunity.
  useLayoutEffect(() => {
    const current = signalRef.current;
    setPending(current ?? null);
    setReaction(null);
    if (!current) return;
    const timer = window.setTimeout(() => setPending(null), 2200);
    return () => window.clearTimeout(timer);
  }, [signal?.id]);

  useLayoutEffect(() => {
    if (!pending || blocked || reducedMotion) {
      setReaction(null);
      if (blocked || reducedMotion) setPending(null);
      return;
    }
    if (!ready || !root.current) { setReaction(null); return; }
    setReaction(pending.kind);
    const timer = window.setTimeout(() => { setReaction(null); setPending(null); }, 800);
    return () => window.clearTimeout(timer);
  }, [pending, ready, blocked, reducedMotion, root]);
  return reaction;
}
