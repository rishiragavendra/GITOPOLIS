import type { WorldData, WorldInput } from '../gen/world';

let worker: Worker | null | undefined;
let seq = 0;
const waiting = new Map<number, { ok: (w: WorldData) => void; no: (e: unknown) => void }>();

function getWorker() {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL('../gen/worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ id: number; world?: WorldData; error?: string }>) => { const w = waiting.get(e.data.id); waiting.delete(e.data.id); if (e.data.world) w?.ok(e.data.world); else w?.no(new Error(e.data.error)); };
    worker.onerror = () => { worker = null; for (const [, w] of waiting) w.no(new Error('worker')); waiting.clear(); };
  } catch { worker = null; }
  return worker;
}

/** Builds a city off the main thread, or on it when workers are unavailable. */
export async function requestWorld(input: WorldInput): Promise<WorldData> {
  const w = getWorker();
  if (w) {
    try { const id = ++seq; return await new Promise<WorldData>((ok, no) => { waiting.set(id, { ok, no }); w.postMessage({ id, input }); }); }
    catch { /* fall through to the main thread */ }
  }
  return (await import('../gen/world')).generateWorld(input);
}
