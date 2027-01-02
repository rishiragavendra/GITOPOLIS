import { generateWorld, type WorldData, type WorldInput } from './world';

const scope = self as unknown as { onmessage: ((e: MessageEvent<{ id: number; input: WorldInput }>) => void) | null; postMessage(m: unknown, t?: Transferable[]): void };
export function transferables(d: WorldData): Transferable[] {
  const m = (a: WorldData['statics']) => [a.position.buffer, a.normal.buffer, a.aCol.buffer, a.aFx.buffer, a.aGrow.buffer, a.index.buffer];
  return [...m(d.statics), ...d.minis.flatMap((x) => m(x.mesh)), d.water.position.buffer, d.water.uv.buffer, d.water.kind.buffer, d.water.index.buffer] as Transferable[];
}
scope.onmessage = (e) => {
  try { const world = generateWorld(e.data.input); scope.postMessage({ id: e.data.id, world }, transferables(world)); }
  catch (err) { scope.postMessage({ id: e.data.id, error: String(err) }); }
};
