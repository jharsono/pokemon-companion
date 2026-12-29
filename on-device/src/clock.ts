const MAX_STEP_MS = 1000;

/**
 * Milliseconds that only move forward, in steps of a second at most. The bar's wall clock jumps when it syncs, and a
 * stalled request must not become a teleport.
 */
export function steadyClock(wall: () => number): () => number {
  let last = wall();
  let elapsed = 0;
  return () => {
    const now = wall();
    elapsed += Math.min(MAX_STEP_MS, Math.max(0, now - last));
    last = now;
    return elapsed;
  };
}
