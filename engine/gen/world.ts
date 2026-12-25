import { Rng } from '@/lib/random';
import { classify } from '@/lib/scoring/levels';
import { computeScore } from '@/lib/scoring/score';
import type { DayCount, ThemeId } from '@/types';
import { SAKURA_ARCHETYPES } from '../themes/sakura/buildings';
import { TERRA_ARCHETYPES } from '../themes/terra/buildings';
import { buildCivic, type Landmark, torii } from './civic';
import { type PropId, PROP_IDS } from './flora';
import { bridgesFor, buildGround, buildQuayRail, buildRail, deckHeight, railPath, zoneAt } from './ground';
import { BED_Y, buildPlots, type District, heightAt, place, type Plot, RAIL, RIVER, ROAD_V, ROADS_U, site, U, V, type Warp, WATER_Y } from './layout';
import { KIND, lerp, type MeshArrays, MeshBuilder, tint, type V3 } from './mesh';
import { SAKURA as S, TERRA as T } from './palettes';


export interface WorldInput {
  days: DayCount[];
  range: { from: string; to: string };
  seed: string;
  theme: ThemeId;
  level: number;
  earlierSustained: number;
  detail: number; // 0 low, 1 medium, 2 high
  density: number; // 0–1.5
  history: { year: number; days: DayCount[] }[];
}
export interface WaterArrays { position: Float32Array; uv: Float32Array; kind: Float32Array; index: Uint32Array }
export interface Route { pts: Float32Array; closed: boolean }
export interface BuiltPlot extends Plot { top: number; arch: string }
export interface WorldData {
  statics: MeshArrays;
  water: WaterArrays;
  props: Partial<Record<PropId, Float32Array>>; // x, y, z, rot, scale per instance
  plots: BuiltPlot[];
  districts: District[];
  landmarks: Landmark[];
  routes: { cars: Route[]; rail: Route | null; river: Route; walks: Route[]; air: Route[] };
  minis: { mesh: MeshArrays; year: number; x: number; y: number; z: number; scale: number }[];
  levelDays: number[];
  warp: Warp;
  ms: number;
}

/** First day on which each level was reached, replayed from the data itself. */
export function replayLevels(days: DayCount[], level: number, earlierSustained: number): number[] {
  const out: number[] = Array.from({ length: 12 }, () => -1);
  let top = 1;
  for (let i = 0; i < days.length && top < level; i += i + 3 < days.length ? 3 : Math.max(1, days.length - 1 - i)) {
    const l = Math.min(level, classify(computeScore(days.slice(0, i + 1)), earlierSustained).level);
    for (; top < l; top++) out[top] = i;
    if (i === days.length - 1) break;
  }
  for (; top < level; top++) out[top] = Math.max(0, days.length - 1);
  return out;
}

export function seedFor(login: string, from: string) { return `gitopolis:1:${login.toLowerCase()}:${from.slice(0, 4)}`; }

function gardenPiece(b: MeshBuilder, r: Rng, terra: boolean) {
  const k = r.int(0, 3);
  if (terra) {
    if (k === 0) { for (let i = 0; i < 4; i++) { b.box((i - 1.5) * 0.62, -0.2, 0, 0.46, 0.32, 2, { c: 0x8a5a36, r: 1 }); for (let j = 0; j < 5; j++) b.blob((i - 1.5) * 0.62, 0.2, (j - 2) * 0.38, 0.14, 0.16, 0.14, [T.leaf, T.flower2, T.flower, T.moss][(i + j) % 4], { seg: 5 }); } }
    else if (k === 1) { b.lathe(0, -0.3, 0, [[1.25, 0], [1.2, 0.36], [1.02, 0.36], [1, 0.26]], 14, T.stone); b.lathe(0, -0.04, 0, [[1.02, 0], [0, 0]], 14, T.water); for (let i = 0; i < 4; i++) b.blob(Math.sin(i * 1.7) * 0.6, 0, Math.cos(i * 1.7) * 0.6, 0.18, 0.03, 0.18, T.leaf, { seg: 6 }); b.box(1.35, 0, 0.4, 0.3, 0.24, 0.3, T.rock); }
    else if (k === 2) { for (const x of [-0.8, 0.8]) for (const z of [-0.8, 0.8]) b.box(x, -0.3, z, 0.12, 1.8, 0.12, T.wood); for (let i = 0; i < 5; i++) b.box(0, 1.5, (i - 2) * 0.42, 2.1, 0.08, 0.1, T.plank); for (let i = 0; i < 6; i++) b.blob(r.range(-0.9, 0.9), 1.62, r.range(-0.8, 0.8), 0.26, 0.15, 0.26, { ...T.leaf, k: KIND.leafA }, { seg: 5 }); b.box(0, 0.24, 0, 0.9, 0.07, 0.5, T.plank); b.box(0, -0.1, 0, 0.12, 0.34, 0.12, T.dark); }
    else { for (let i = 0; i < 9; i++) { const a = i * 0.7; b.box(Math.sin(a) * (0.35 + i * 0.1), -0.1, Math.cos(a) * (0.35 + i * 0.1), 0.24, 0.15, 0.24, T.stone, { rot: a }); } b.lathe(0, -0.1, 0, [[0.24, 0], [0.18, 0.5], [0.42, 0.6], [0.34, 0.6]], 9, T.stone); b.blob(0, 0.56, 0, 0.26, 0.2, 0.26, T.flower, { seg: 6 }); }
  } else {
    if (k === 0) { b.box(0, -0.4, 0, 2.6, 0.45, 2.3, S.timber); b.box(0, -0.3, 0, 2.44, 0.38, 2.14, S.gravel); for (let i = 0; i < 6; i++) b.box(0, 0.08, (i - 2.5) * 0.34, 2.2, 0.02, 0.05, tint(S.gravel, 0.86)); for (const [x, z, q] of [[-0.5, 0.2, 0.34], [0.55, -0.4, 0.26], [0.2, 0.62, 0.16]]) { b.ring(x, 0.09, z, q * 1.7, 0.025, 14, tint(S.gravel, 0.84)); b.blob(x, 0.12, z, q, q * 1.1, q * 0.8, S.stone, { seg: 6, bump: 0.2, low: 0.6 }); } }
    else if (k === 1) { b.lathe(0, -0.3, 0, [[1.3, 0], [1.25, 0.34], [1.05, 0.34], [1.02, 0.24]], 12, S.stone, { squash: 0.8 }); b.lathe(0, -0.06, 0, [[1.06, 0], [0, 0]], 12, S.water, { squash: 0.8 }); for (let i = 0; i < 5; i++) b.blob(Math.sin(i * 1.4) * 0.6, -0.02, Math.cos(i * 1.4) * 0.46, 0.06, 0.03, 0.18, [S.red, S.pearl, S.gold][i % 3], { seg: 5 }); for (let i = 0; i < 6; i++) { const q = (i / 5) * 2 - 1; b.box(q * 1.2, 0.12 + 0.34 * (1 - q * q), 0, 0.5, 0.07, 0.5, S.red); } }
    else if (k === 2) { torii(b, 0, 0.5, 1.4, 1.7); b.box(0, -0.3, -0.5, 0.9, 0.5, 0.7, S.stone); b.box(0, 0.2, -0.5, 0.5, 0.42, 0.4, S.plaster); b.pane(0, -0.29, 0, 0.26, 0.24, 0.28, S.paper); b.curl(0, 0.62, -0.5, 0.5, 0.4, 0.34, 0.2, S.tile, S.timber, S.plaster, 4); for (let i = 0; i < 3; i++) b.box(0, -0.12, 0.9 + i * 0.26, 0.5, 0.17, 0.18, S.stone); }
    else { b.box(0, -0.2, 0, 1.7, 0.42, 1.2, S.plank); b.box(0, 0.22, 0, 1.6, 0.04, 1.1, S.red); b.cyl(0.4, 0.2, -0.3, 0.04, 0.03, 1.9, 5, S.timber); b.lathe(0.4, 1.7, -0.3, [[1.15, 0], [0.6, 0.28], [0, 0.42]], 12, S.red, { colors: [S.red.c, S.rose.c, S.gold.c] }); for (let i = 0; i < 3; i++) b.cyl(-0.4 + i * 0.2, 0.26, 0.2, 0.05, 0.06, 0.08, 6, S.plaster); }
  }
}

export function buildWater(w: Warp): WaterArrays {
  const pos: number[] = [], uv: number[] = [], kind: number[] = [], idx: number[] = [], nu = 8, nv = 90;
  const push = (p: V3, a: number, b: number, k: number) => { pos.push(...p); uv.push(a, b); kind.push(k); return pos.length / 3 - 1; };
  const grid = (n: number, m: number, f: (i: number, j: number) => number) => { const id: number[][] = []; for (let i = 0; i <= n; i++) { id.push([]); for (let j = 0; j <= m; j++) id[i].push(f(i, j)); } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) idx.push(id[i][j], id[i][j + 1], id[i + 1][j + 1], id[i][j], id[i + 1][j + 1], id[i + 1][j]); };
  grid(nu, nv, (i, j) => { const v = (j / nv) * V, [x, z] = place(lerp(RIVER.a - 0.4, RIVER.b + 0.4, i / nu), v, w); return push([x, WATER_Y, z], i / nu, v, 0); });
  const x0 = RIVER.a - U / 2, x1 = RIVER.b - U / 2;
  // back face, seen from behind the city
  grid(1, 1, (i, j) => push([lerp(x1, x0, i), lerp(WATER_Y, BED_Y, j), -V / 2 - 0.02], i, j, 1));
  // the fall at the front edge
  grid(nu, 26, (i, j) => { const t = j / 26, fall = 58 * t * t + 1.5 * t; return push([lerp(x0, x1, i / nu) * 1 + (i / nu - 0.5) * 2.4 * t, WATER_Y - fall, V / 2 + 5.2 * Math.sqrt(t)], i / nu, V + fall, 2); });
  return { position: new Float32Array(pos), uv: new Float32Array(uv), kind: new Float32Array(kind), index: new Uint32Array(idx) };
}

/** An earlier year as a small companion world: same months, same days, simpler massing. */
function miniWorld(year: number, days: DayCount[], theme: ThemeId, seed: string): MeshArrays {
  const b = new MeshBuilder(), t = theme === 'terra', { plots } = buildPlots(days, { from: `${year}-01-01`, to: `${year}-12-31` }, `${seed}:${year}`), k = 0.32, r = new Rng(`${seed}:mini:${year}`);
  b.owner(-1, 0); const W = U * k, D = V * k;
  b.box(0, -1.2, 0, W, 1.2, D, { c: t ? 0x77bb42 : 0x9cc665, r: 1 }); b.box(0, -3.4, 0, W, 2.2, D, { c: t ? 0xad6238 : 0xbd6048, r: 1 });
  b.box((RIVER.mid - U / 2) * k, -0.2, 0, 10 * k, 0.26, D + 0.1, t ? T.water : S.water); for (const q of ROADS_U) b.box(0, -0.2, ((q.from + q.to) / 2 - V / 2) * k, W, 0.24, 4 * k, { c: t ? 0xd8cdb2 : 0xc9bfc6, r: 1 }); b.box((35.5 - U / 2) * k, -0.2, 0, 4 * k, 0.25, D, { c: t ? 0xd8cdb2 : 0xc9bfc6, r: 1 });
  const n = 10, dep = 17; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const R = (a: number, c: number): V3 => { const x = (a / n) * 2 - 1, z = (c / n) * 2 - 1, d = Math.max(Math.abs(x), Math.abs(z)), q = Math.pow(1 - Math.pow(d, 1.6), 0.8); return [(x * W) / 2, -3.4 - dep * q * (0.7 + 0.3 * Math.sin(a * 2.1 + year) * Math.cos(c * 1.7)), (z * D) / 2]; }; b.quad(R(i, j), R(i + 1, j), R(i + 1, j + 1), R(i, j + 1), tint({ c: t ? 0x7d5a46 : 0x766079, r: 1 }, r.range(0.85, 1.1))); }
  for (const p of plots) {
    const x = (p.u - U / 2) * k, z = (p.v - V / 2) * k;
    if (p.count > 0) { const h = p.height * k, w = 0.86; b.box(x, 0, z, w, h * 0.78, w, r.pick(t ? [T.ivory, T.plank, T.sage, T.white] : [S.plaster, S.cream, S.plaster]), { rot: p.rot }); if (t) { if (p.tier < 3) b.box(x, h * 0.78, z, w * 1.1, h * 0.3, w * 1.1, T.clay, { top: 0.15, rot: p.rot }); else { b.box(x, h * 0.78, z, w * 0.95, 0.1, w * 0.95, T.moss, { rot: p.rot }); b.blob(x, h * 0.78 + 0.22, z, 0.3, 0.24, 0.3, T.leaf, { seg: 5 }); } } else for (let q = 0, m = Math.max(1, Math.min(4, p.tier - 1)); q < m; q++) b.box(x, h * 0.78 * ((q + 1) / m) - 0.05, z, w * 1.5 - q * 0.12, 0.26, w * 1.5 - q * 0.12, S.tile, { top: q === m - 1 ? 0.1 : 0.7, rot: p.rot }); }
    else if (r.chance(0.42)) b.blob(x, 0.3, z, 0.36, 0.34, 0.36, t ? { ...T.leaf, k: KIND.leafA } : { ...S.blossom, k: KIND.leafA }, { seg: 5, bump: 0.12, seed: x });
  }
  return b.finish();
}

export function generateWorld(input: WorldInput): WorldData {
  const t0 = performance.now(), { theme, level, seed, days, detail, density } = input, terra = theme === 'terra';
  const { plots, districts, warp } = buildPlots(days, input.range, seed);
  const levelDays = replayLevels(days, level, input.earlierSustained);
  const b = new MeshBuilder();
  buildGround(b, warp, theme, level, seed, detail);
  buildQuayRail(b, warp, theme, level);
  buildRail(b, warp, theme, level, levelDays[3]);
  const landmarks = buildCivic(b, warp, theme, level, levelDays, seed);

  // Homes, towers and gardens. The archetype depends on the date, so it survives a theme change in kind and scale.
  const arch = terra ? TERRA_ARCHETYPES : SAKURA_ARCHETYPES;
  const maxTop = (from: number) => b.topSince(from);
  const built: BuiltPlot[] = plots.map((p) => {
    const start = b.n, r = new Rng(p.seed);
    b.at(p.x, p.y, p.z, p.rot);
    if (p.state === 'built') {
      const a = arch[p.tier][p.seed % arch[p.tier].length];
      b.owner(p.index, p.y - 0.3);
      a.build({ b, r, h: p.height * r.range(0.94, 1.06), count: p.count, detail });
      return { ...p, arch: a.id, top: maxTop(start) };
    }
    if (p.state === 'rest' && (p.seed >>> 5) % 100 < 26) { b.owner(-1, p.y); gardenPiece(b, r, terra); return { ...p, arch: 'garden', top: p.y + 1.6 }; }
    return { ...p, arch: p.state === 'rest' ? 'meadow' : p.state, top: p.y + 1.4 };
  });

  // Gateways over the main street
  if (level >= 3) for (const v of [56.6, 81.4]) {
    const s = site((ROAD_V[0] + ROAD_V[1]) / 2, v, warp); b.at(s.x, s.y, s.z, s.rot).owner(levelDays[2], s.y);
    if (terra) { const n = 12, f = (k: number, q: number): V3 => { const a = (k / n) * Math.PI; return [-Math.cos(a) * (2.7 + q), Math.sin(a) * (3.4 + q), 0]; }; for (let k = 0; k < n; k++) { b.beam(f(k, 0), f(k + 1, 0), 0.32, T.wood); b.blob(...f(k + 0.5, 0.25), 0.46, 0.34, 0.4, { ...T.leaf, k: KIND.leafA }, { seg: 6, bump: 0.15, seed: k }); if (k % 3 === 1) b.blob(...f(k + 0.5, 0.55), 0.16, 0.14, 0.3, T.flower, { seg: 5 }); } }
    else torii(b, 0, 0, 5.4, 4.2);
  }
  // Roadside power lines and poles in Sakura, as in the reference diorama
  if (!terra && level >= 3) {
    b.owner(levelDays[2], 0); let prev: V3 | null = null;
    for (let v = 6; v < V - 4; v += 9.5) { if (ROADS_U.some((q) => v > q.from - 0.6 && v < q.to + 0.6)) continue; const s = site(ROAD_V[1] - 0.35, v, warp); b.at(0, 0, 0); b.cyl(s.x, s.y - 0.2, s.z, 0.09, 0.06, 4.4, 6, S.dark); b.beam([s.x - 0.6, s.y + 3.8, s.z], [s.x + 0.6, s.y + 3.8, s.z], 0.08, S.dark); const p: V3 = [s.x, s.y + 3.85, s.z]; if (prev && v < 200) for (const o of [-0.5, 0.5]) { const mid: V3 = [(p[0] + prev[0]) / 2 + o, (p[1] + prev[1]) / 2 - 0.5, (p[2] + prev[2]) / 2]; b.beam([prev[0] + o, prev[1], prev[2]], mid, 0.025, S.dark); b.beam(mid, [p[0] + o, p[1], p[2]], 0.025, S.dark); } prev = p; }
  }

  // Scatter
  const props: Record<PropId, number[]> = Object.fromEntries(PROP_IDS.map((k) => [k, []])) as never;
  const r = new Rng(`${seed}:scatter`); // same stream for both themes, so greenery keeps its places too
  const taken = built.filter((p) => p.state === 'built' || p.state === 'future').map((p) => [p.u, p.v, 2.1] as const);
  const marks: (readonly [number, number, number])[] = [[52, 69, 7], [21, 65.4, 6], [28, 70.5, 6], [7.5, 69, 7], [89.5, 69, 7], [103, 69, 8]];
  const put = (id: PropId, u: number, v: number, s: number, dy = 0) => { const [x, z] = place(u, v, warp); props[id].push(x, heightAt(u, v, warp) + dy, z, r.next() * 6.283, s); };
  const free = (u: number, v: number, pad: number) => {
    if (u < 0.6 || v < 0.6 || u > U - 0.6 || v > V - 0.6) return false;
    for (const [du, dv] of [[0, 0], [pad, 0], [-pad, 0], [0, pad], [0, -pad]]) if (zoneAt(u + du, v + dv, level) !== 'grass') return false;
    if (taken.some(([a, c, q]) => Math.max(Math.abs(a - u), Math.abs(c - v)) < q + pad * 0.5)) return false;
    return !marks.some(([a, c, q]) => Math.hypot(a - u, c - v) < q);
  };
  const underRail = (u: number, v: number) => level >= 4 && (Math.abs(u - RAIL.inset) < 1.9 || Math.abs(u - (U - RAIL.inset)) < 1.9 || Math.abs(v - RAIL.inset) < 1.9 || Math.abs(v - (V - RAIL.inset)) < 1.9);
  const tree = (u: number, v: number, s: number) => {
    const grove = Math.sin(u * 0.13 + warp.h) + Math.cos(v * 0.11 - warp.h);
    const q = r.next(), id: PropId = terra ? (grove > 0.7 ? (q < 0.7 ? 'treeB' : 'treeA') : q < 0.42 ? 'treeA' : q < 0.62 ? 'treeC' : q < 0.84 ? 'treeD' : 'treeB') : grove > 1.05 && q < 0.75 ? 'treeC' : q < 0.52 ? 'treeA' : q < 0.84 ? 'treeD' : 'treeB';
    if (underRail(u, v)) return put('bush', u, v, 1.1 * s + 0.4);
    put(id, u, v, s * (id === 'treeD' ? 0.92 : 1));
  };
  for (const p of built) {
    if (p.state === 'built') { if (p.tier <= 2) for (const [a, c] of [[-1.55, 1.5], [1.6, 1.45], [1.5, -1.55]]) if (r.chance(0.42 * density)) put(r.chance(0.6) ? 'bush' : 'flowers', p.u + a, p.v + c, r.range(0.7, 1)); continue; }
    if (p.state === 'future') { put('stake', p.u - 1.3, p.v + 1.2, 1.2); for (let i = 0; i < 3 * density; i++) put(r.chance(0.8) ? 'grass' : 'flowers', p.u + r.range(-1.4, 1.4), p.v + r.range(-1.3, 1.3), r.range(0.8, 1.3)); continue; }
    if (p.arch === 'garden') { if (r.chance(0.5)) put('bush', p.u + 1.5, p.v + 1.4, 1); if (r.chance(0.6)) tree(p.u - 1.5, p.v - 1.4, r.range(0.6, 0.85)); continue; }
    const lively = level >= 2 ? 1 : 0.8, k = r.next();
    if (k < 0.62 * lively + 0.1) { const n = p.state === 'blank' ? r.int(1, 3) : r.int(1, 2); for (let i = 0; i < n; i++) tree(p.u + r.range(-1.1, 1.1), p.v + r.range(-1, 1), r.range(0.72, 1.18)); }
    else if (k < 0.8) { put('rock', p.u + r.range(-0.8, 0.8), p.v + r.range(-0.6, 0.6), r.range(0.8, 1.5)); tree(p.u + 0.9, p.v - 0.7, r.range(0.6, 0.85)); }
    for (let i = 0; i < 5 * density; i++) put(r.pick(['grass', 'grass', 'flowers', 'bush'] as PropId[]), p.u + r.range(-1.6, 1.6), p.v + r.range(-1.5, 1.5), r.range(0.7, 1.2));
  }
  for (let i = 0, n = 420; i < n; i++) { const u = r.range(0, U), v = r.range(0, V), s = r.range(0.7, 1.2); if (free(u, v, 0.7)) tree(u, v, s); }
  for (let i = 0, n = 1500 * density; i < n; i++) { const u = r.range(0, U), v = r.range(0, V); if (free(u, v, 0.15)) put(r.chance(0.68) ? 'grass' : r.chance(0.6) ? 'flowers' : 'bush', u, v, r.range(0.7, 1.25)); }
  const open = bridgesFor(level).map((i) => ROADS_U[i]), nearBridge = (v: number, pad: number) => ROADS_U.some((q) => v > q.from - pad && v < q.to + pad) && (level >= 3 || open.some((q) => v > q.from - pad && v < q.to + pad));
  for (let v = 3.4, i = 0; v < V - 2; v += 3.6, i++) if (!nearBridge(v, 1.5)) for (const u of [RIVER.bankA + 0.6, RIVER.bankB - 0.6]) i % 3 === 1 ? (level >= 2 && put('lamp', u + (u < RIVER.mid ? 0.9 : -0.9), v, 1)) : i % 6 === 3 ? put('bench', u, v, 1.1) : put(terra && i % 4 === 0 ? 'treeC' : 'treeA', u, v, r.range(0.72, 0.95));
  if (level >= 3 || !terra) {
    for (const q of ROADS_U) for (let u = 4; u < U; u += 8.4) if ((u < RIVER.bankA - 1 || u > RIVER.bankB + 1) && (u < ROAD_V[0] - 1 || u > ROAD_V[1] + 1)) { put('lamp', u, q.from + 0.36, 1); put('lamp', u + 4.2 < U - 1 && !(u + 4.2 > RIVER.bankA - 1 && u + 4.2 < RIVER.bankB + 1) && !(u + 4.2 > ROAD_V[0] - 1 && u + 4.2 < ROAD_V[1] + 1) ? u + 4.2 : u, q.to - 0.36, 1); }
    for (let v = 9; v < V - 3; v += 8.8) if (!ROADS_U.some((q) => v > q.from - 1 && v < q.to + 1)) put('lamp', ROAD_V[0] + 0.36, v, 1);
  }
  if (level >= 4) for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; put(i % 2 ? 'bench' : 'lamp', 52 + Math.sin(a) * 9.4, 69 + Math.cos(a) * 6.2, 1); }
  b.at(0, 0, 0).owner(-1, 0);

  // Routes
  const route = (pts: V3[], closed: boolean): Route => ({ pts: new Float32Array(pts.flat()), closed });
  const on = (u: number, v: number): V3 => { const [x, z] = place(u, v, warp); return [x, deckHeight(u, v, warp) + 0.07, z]; };
  const cars: Route[] = [];
  if (level >= 3) {
    for (const q of ROADS_U) { const c = (q.from + q.to) / 2, o = (q.to - q.from) / 2 - CURB_LANE, pts: V3[] = []; for (let u = 2; u <= U - 2; u += 1.5) pts.push(on(u, c + o)); for (let a = 1; a < 6; a++) pts.push(on(U - 2 + Math.sin((a / 6) * Math.PI) * o, c + Math.cos((a / 6) * Math.PI) * o)); for (let u = U - 2; u >= 2; u -= 1.5) pts.push(on(u, c - o)); for (let a = 1; a < 6; a++) pts.push(on(2 - Math.sin((a / 6) * Math.PI) * o, c - Math.cos((a / 6) * Math.PI) * o)); cars.push(route(pts, true)); }
    const c = (ROAD_V[0] + ROAD_V[1]) / 2, o = 0.85, pts: V3[] = []; for (let v = 2; v <= V - 2; v += 1.5) pts.push(on(c - o, v)); for (let a = 1; a < 6; a++) pts.push(on(c - Math.cos((a / 6) * Math.PI) * o, V - 2 + Math.sin((a / 6) * Math.PI) * o)); for (let v = V - 2; v >= 2; v -= 1.5) pts.push(on(c + o, v)); for (let a = 1; a < 6; a++) pts.push(on(c + Math.cos((a / 6) * Math.PI) * o, 2 - Math.sin((a / 6) * Math.PI) * o)); cars.push(route(pts, true));
  }
  const riv: V3[] = []; for (let v = 5; v <= V - 9; v += 2) { const [x, z] = place(RIVER.mid - 2.1, v, warp); riv.push([x, WATER_Y, z]); } for (let a = 1; a < 6; a++) { const [x, z] = place(RIVER.mid - Math.cos((a / 6) * Math.PI) * 2.1, V - 9 + Math.sin((a / 6) * Math.PI) * 2.1, warp); riv.push([x, WATER_Y, z]); } for (let v = V - 9; v >= 5; v -= 2) { const [x, z] = place(RIVER.mid + 2.1, v, warp); riv.push([x, WATER_Y, z]); } for (let a = 1; a < 6; a++) { const [x, z] = place(RIVER.mid + Math.cos((a / 6) * Math.PI) * 2.1, 5 - Math.sin((a / 6) * Math.PI) * 2.1, warp); riv.push([x, WATER_Y, z]); }
  const walks: Route[] = [RIVER.bankA + 1.9, RIVER.bankB - 1.9].map((u) => { const pts: V3[] = []; for (let v = 2; v <= V - 2; v += 2) pts.push(on(u - 0.28, v)); for (let v = V - 2; v >= 2; v -= 2) pts.push(on(u + 0.28, v)); return route(pts, true); });
  for (const q of [ROADS_U[1], ROADS_U[2]]) { const pts: V3[] = []; for (let u = 2; u <= U - 2; u += 2) pts.push(on(u, q.from + 0.3)); for (let u = U - 2; u >= 2; u -= 2) pts.push(on(u, q.from + 0.5)); walks.push(route(pts, true)); }
  const air: Route[] = [[62, 30, 0], [48, 40, 2], [78, 52, 4]].map(([R, y, ph]) => route(Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * 6.283; return [Math.cos(a) * R, y + 4 * Math.sin(a * 2 + ph), Math.sin(a) * R * 1.12] as V3; }), true));

  const spots: [number, number, number][] = [[-150, -6, -70], [-60, 10, -190], [80, -2, -190], [168, 14, -60], [-176, 22, 60], [176, -12, 70], [10, 44, -250], [-150, 48, -180]];
  const minis = input.history.slice(0, detail > 0 ? 8 : 4).map((h, i) => ({ year: h.year, mesh: miniWorld(h.year, h.days, theme, seed), x: spots[i][0], y: spots[i][1], z: spots[i][2], scale: 1.15 }));

  return {
    statics: b.finish(), water: buildWater(warp), props: Object.fromEntries(PROP_IDS.filter((k) => props[k].length).map((k) => [k, new Float32Array(props[k])])),
    plots: built, districts, landmarks, routes: { cars, rail: level >= 4 ? route(railPath(warp), true) : null, river: route(riv, true), walks, air }, minis, levelDays, warp, ms: Math.round(performance.now() - t0),
  };
}
const CURB_LANE = 1.55;


