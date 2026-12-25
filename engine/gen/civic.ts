import { Rng } from '@/lib/random';
import type { ThemeId } from '@/types';
import { heightAt, site, type Warp } from './layout';
import { KIND, type Mat, type MeshBuilder, tint, type V3 } from './mesh';
import { SAKURA as S, TERRA as T } from './palettes';
import { miniTree, planter, rail } from './parts';

/**
 * Public works. Each one belongs to a level and rises, during playback, on the
 * day that level was first reached. Consistency builds these, not volume.
 */
export interface Landmark { id: string; name: string; level: number; x: number; y: number; z: number; height: number; radius: number; note: string }
interface Ctx { b: MeshBuilder; r: Rng; terra: boolean }
interface Def { id: string; level: number; until?: number; terra: string; sakura: string; note: string; height: number; radius: number; at: { u: number; v: number; y?: number } | { x: number; y: number; z: number }; build: (c: Ctx) => void }

const leaf: Mat = { ...T.leaf, k: KIND.leafA, s: 0.15 }, bloom: Mat = { ...S.blossom, k: KIND.leafA, s: 0.15 };
const turfT: Mat = { ...T.moss, k: KIND.leafA };

function torii(b: MeshBuilder, x: number, z: number, w: number, h: number, m = S.red) {
  for (const s of [-1, 1]) { b.cyl(x + (s * w) / 2, 0, z, 0.075 * h, 0.06 * h, h * 0.9, 8, m); b.cyl(x + (s * w) / 2, -0.4, z, 0.1 * h, 0.1 * h, 0.5, 8, S.dark); }
  b.box(x, h * 0.7, z, w * 1.16, 0.07 * h, 0.07 * h, m); b.box(x, h * 0.77, z, 0.16 * h * 0.5, 0.13 * h, 0.05 * h, S.gold);
  const n = 8; for (let i = 0; i < n; i++) { const f = (k: number): V3 => { const q = (k / n) * 2 - 1; return [x + q * w * 0.74, h * 0.93 + 0.09 * h * q * q, z]; }; b.beam(f(i), f(i + 1), 0.09 * h, m); const g = (k: number): V3 => { const p = f(k); return [p[0], p[1] + 0.075 * h, p[2]]; }; b.beam(g(i), g(i + 1), 0.075 * h, S.ink); }
}
function islet(b: MeshBuilder, r: Rng, R: number, terra: boolean, depth = 1.2) {
  const seg = 14, off = r.range(0, 6);
  b.lathe(0, -R * depth, 0, [[0, 0], [R * 0.24, R * 0.22], [R * 0.5, R * 0.55 * depth], [R * 0.86, R * depth - 0.9], [R, R * depth - 0.3], [R * 0.97, R * depth], [0, R * depth]], seg, { c: 0x8d6b55, r: 1 },
    { ripple: (a, k) => (k < 6 ? 1 + 0.16 * Math.sin(a * 3 + off + k) + 0.1 * Math.cos(a * 5 - k * 2) : 1), colors: terra ? [0x5b5550, 0x6d6259, 0x86705c, 0x9c6b46, 0x6fae3d, 0x7cc044, 0x86c84c] : [0x574f73, 0x6a5f83, 0x86708d, 0xa36f72, 0x86b85a, 0x9cc766, 0xaacf74] });
}
function pagodaTower(b: MeshBuilder, tiers: number, w0: number, H: number, roof: Mat, wood: Mat) {
  const f = H / tiers;
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers, w = w0 * (1 - 0.5 * t), y = i * f;
    b.box(0, y, 0, w, f * 0.6, w, S.plaster); const n = 5;
    for (let s = 0; s < 4; s++) { for (let k = 0; k <= n; k++) b.slab(s, w / 2 - 0.02, (k / n - 0.5) * w, y, 0.16, f * 0.6, 0.1, wood); for (let k = 0; k < n; k++) b.pane(s, w / 2 + 0.03, ((k + 0.5) / n - 0.5) * w, y + f * 0.1, (w / n) * 0.72, f * 0.4, { ...S.paper, e: 0.95 }); }
    b.box(0, y + f * 0.56, 0, w + 0.5, 0.18, w + 0.5, wood); if (i) rail(b, w + 0.8, w + 0.8, y, wood, { h: 0.34, step: 0.6 });
    const top = i === tiers - 1; b.sweep(0, y + f * 0.6, 0, w, w, f * (top ? 0.62 : 0.4), w0 * 0.2, roof, S.gold, top ? { topW: 0, lift: 0.7, seg: 14, rows: 5 } : { topW: w * 0.86, topD: w * 0.86, lift: 0.6, seg: 14, rows: 4 });
  }
}

const DEFS: Def[] = [
  { id: 'hearth', level: 1, until: 3, terra: 'Village well', sakura: 'First shrine', note: 'Where every settlement begins.', height: 3, radius: 2, at: { u: 52, v: 69 }, build: ({ b, r, terra }) => {
    if (terra) { b.lathe(0, -0.3, 0, [[0.9, 0], [0.9, 1], [0.7, 1], [0.7, 0.6]], 12, T.stone); for (const s of [-1, 1]) b.box(s * 0.75, 0, 0, 0.14, 2, 0.14, T.dark); b.gable(0, 1.95, 0, 2, 1.5, 0.7, 0.2, T.clay, T.plank); b.beam([-0.75, 1.5, 0], [0.75, 1.5, 0], 0.1, T.wood); for (let i = 0; i < 6; i++) planter(b, Math.sin(i * 1.05) * 2.2, 0, Math.cos(i * 1.05) * 2.2, 0.6, 0.3, T.wood, i % 2 ? T.flower : leaf, r); }
    else { torii(b, 0, 2.6, 2, 2.6); b.box(0, -0.4, 0, 2.4, 0.7, 2, S.stone); b.box(0, 0.3, 0, 1.5, 1, 1.2, S.plaster); for (const x of [-0.75, 0.75]) for (const z of [-0.6, 0.6]) b.box(x, 0.3, z, 0.13, 1, 0.13, S.red); b.pane(0, 0.62, 0, 0.45, 0.8, 0.7, S.paper); b.curl(0, 1.3, 0, 1.5, 1.2, 0.9, 0.5, S.tile, S.gold, S.plaster); }
  } },
  { id: 'market', level: 3, terra: 'Harvest market', sakura: 'Lantern market', note: 'Opens when the township takes shape.', height: 2, radius: 5, at: { u: 21, v: 65.4 }, build: ({ b, r, terra }) => {
    for (let i = 0; i < 5; i++) { const x = (i - 2) * 2, m = terra ? [T.clay, T.ochre, T.teal][i % 3] : [S.red, S.noren, S.rose][i % 3]; b.box(x, -0.4, 0, 1.5, 1.1, 0.8, terra ? T.plank : S.plank); for (const s of [-0.7, 0.7]) b.box(x + s, 0, 0.5, 0.07, 1.5, 0.07, T.dark); for (let k = 0; k < 4; k++) b.quad([x - 0.85 + k * 0.425, 1.42, 0.85], [x - 0.85 + (k + 1) * 0.425, 1.42, 0.85], [x - 0.85 + (k + 1) * 0.425, 1.9, -0.5], [x - 0.85 + k * 0.425, 1.9, -0.5], k % 2 ? m : T.white); for (let k = 0; k < 4; k++) b.blob(x - 0.5 + k * 0.33, 0.78, 0.1, 0.14, 0.12, 0.14, r.pick([T.flower, T.flower2, T.leaf]), { seg: 5 }); if (!terra) b.lathe(x + 0.8, 1.1, 0.8, [[0.06, 0], [0.13, 0.08], [0.13, 0.24], [0.06, 0.32]], 8, S.lantern); }
  } },
  { id: 'fountain', level: 4, terra: 'Spring plaza', sakura: 'Koi plaza', note: 'The central plaza of a true city.', height: 3, radius: 6, at: { u: 52, v: 69 }, build: ({ b, r, terra }) => {
    const rimM = terra ? T.stone : S.stone, wat = terra ? T.water : S.water;
    b.lathe(0, -0.6, 0, [[5.6, 0], [5.6, 0.95], [5.1, 0.95], [5.1, 0.7]], 28, rimM); b.lathe(0, 0.14, 0, [[5.12, 0], [0, 0]], 28, wat);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; if (terra) planter(b, Math.sin(a) * 6.4, 0, Math.cos(a) * 6.4, 0.8, 0.8, T.wood, i % 3 ? leaf : T.flower2, r); else if (i % 2) { b.blob(Math.sin(a) * 4, 0.17, Math.cos(a) * 4, 0.34, 0.03, 0.34, S.moss, { seg: 7 }); b.blob(Math.sin(a) * 4, 0.24, Math.cos(a) * 4, 0.13, 0.09, 0.13, S.rose, { seg: 6 }); } else b.blob(Math.sin(a) * 3.1, 0.16, Math.cos(a) * 3.1, 0.1, 0.04, 0.3, r.chance(0.5) ? S.red : S.pearl, { seg: 6 }); }
  } },
  { id: 'station', level: 4, terra: 'Riverline station', sakura: 'Blossom line station', note: 'The railway links every district.', height: 9, radius: 7, at: { u: 7.5, v: 69 }, build: ({ b, terra }) => {
    const top = 5.1; for (const z of [-5, -2.5, 0, 2.5, 5]) for (const x of [-3.6, 1.6]) b.box(x * 0.7, -1.5, z, 0.4, top + 1.4, 0.4, terra ? T.wood : S.red);
    b.box(-0.8, top - 0.1, 0, 5, 0.3, 12, terra ? T.plank : S.plank); b.box(0.6, 0, 0, 3.4, 3, 7, terra ? T.ivory : S.plaster); for (const s of [1, 3]) for (let i = 0; i < 5; i++) b.pane(s, s === 1 ? 2.33 : 1.13, (i - 2) * 1.3, 0.5, 0.95, 1.9, terra ? { ...T.glass, e: 1 } : S.paper);
    if (terra) { const n = 10; for (let i = 0; i < n; i++) { const p = (k: number, z: number): V3 => { const a = (k / n) * Math.PI; return [-0.8 - Math.cos(a) * 3, top + 0.3 + Math.sin(a) * 3, z]; }; b.quad(p(i, -6), p(i, 6), p(i + 1, 6), p(i + 1, -6), i < 4 || i > 6 ? { ...T.glass, e: 0.6 } : turfT); b.quad(p(i, 6), p(i, -6), p(i + 1, -6), p(i + 1, 6), { ...T.glass, e: 0.6 }); for (const z of [-6, -3, 0, 3, 6]) b.beam(p(i, z), p(i + 1, z), 0.22, T.wood); } }
    else { for (const z of [-4.6, 0, 4.6]) for (const x of [-2.8, 1.2]) b.box(x, top, z, 0.24, 2.2, 0.24, S.red); b.sweep(-0.8, top + 2.2, 0, 4.4, 11, 1.8, 1, S.tile, S.gold, { topW: 0, topD: 7, lift: 0.7, seg: 14 }); for (const z of [-5, 5]) b.lathe(1.4, top + 1.2, z, [[0.1, 0], [0.26, 0.15], [0.26, 0.5], [0.1, 0.65]], 8, S.lantern); }
  } },
  { id: 'founders', level: 5, terra: 'Founders’ canopy', sakura: 'Founders’ pagoda', note: 'The first great landmark, raised by steady months.', height: 26, radius: 4, at: { u: 52, v: 69 }, build: ({ b, r, terra }) => {
    if (terra) { // branching timber tower with a living crown
      const H = 20; b.lathe(0, 0, 0, [[2.3, 0], [1.5, 2], [1.05, 8], [0.9, 14], [1.3, H]], 16, T.wood, { ripple: (a) => 1 + 0.08 * Math.cos(a * 8) });
      for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; b.tube([[Math.sin(a) * 1, 12, Math.cos(a) * 1], [Math.sin(a) * 1.8, 16, Math.cos(a) * 1.8], [Math.sin(a) * 4.4, H, Math.cos(a) * 4.4], [Math.sin(a) * 5.6, H + 1, Math.cos(a) * 5.6]], 0.12, 5, T.plank); }
      for (const [y, q] of [[7, 2.4], [12, 2.9]]) { b.lathe(0, y, 0, [[1, 0], [q, 0.5], [q, 0.75], [0.9, 0.75]], 20, T.white); for (let i = 0; i < 10; i++) miniTree(b, Math.sin(i * 0.63) * (q - 0.4), y + 0.7, Math.cos(i * 0.63) * (q - 0.4), 1.5, T.dark, leaf, r); b.lathe(0, y + 0.1, 0, [[q * 0.86, 0], [q * 0.98, 0.18]], 20, { ...T.warm, k: KIND.glow }); }
      b.lathe(0, H + 0.6, 0, [[0, 0], [5.6, 0.5], [5.8, 0.8], [0, 1]], 24, turfT); for (let i = 0; i < 22; i++) { const a = i * 2.4, q = 0.6 + i * 0.22; miniTree(b, Math.sin(a) * q, H + 1.3, Math.cos(a) * q, r.range(2, 3.4), T.dark, leaf, r); }
    } else { b.box(0, -0.6, 0, 7, 1.4, 7, S.stone, { top: 0.9 }); for (const s of [0, 1, 2, 3]) b.slab(s, 3.1, 0, 0.2, 1.6, 0.4, 1, S.stone); const y = 0.8; shift(b, y, () => pagodaTower(b, 5, 4.4, 18, S.tile, S.red)); b.cyl(0, 19.4, 0, 0.16, 0.05, 6, 8, S.gold); for (let i = 0; i < 9; i++) b.ring(0, 20.8 + i * 0.42, 0, 0.62 - i * 0.045, 0.07, 14, S.gold); b.blob(0, 25.4, 0, 0.22, 0.32, 0.22, S.gold); }
  } },
  { id: 'museum', level: 5, terra: 'Library of rings', sakura: 'Hall of scrolls', note: 'Keeps the story of every active month.', height: 6, radius: 6, at: { u: 28, v: 70.5 }, build: ({ b, r, terra }) => {
    if (terra) { for (let i = 0; i < 3; i++) { const q = 4.2 - i * 1.05, y = i * 1.7; b.cyl(0, y - (i ? 0 : 1.2), 0, q, q, 1.5 + (i ? 0 : 1.2), 26, i % 2 ? T.plank : T.ivory, turfT); for (let k = 0; k < 18; k++) { const a = (k / 18) * 6.283; b.box(Math.sin(a) * (q + 0.04), y + 0.2, Math.cos(a) * (q + 0.04), 0.6, 1, 0.08, { ...T.glass, e: r.range(0.4, 1) }, { rot: a }); } b.lathe(0, y + 1.42, 0, [[q, 0], [q + 0.3, 0.05], [q + 0.3, 0.2], [q, 0.2]], 26, T.wood); if (i < 2) for (let k = 0; k < 9; k++) b.blob(Math.sin(k * 0.7 + i) * (q - 0.5), y + 1.72, Math.cos(k * 0.7 + i) * (q - 0.5), 0.34, 0.26, 0.34, tint(leaf, r.range(0.8, 1.2)), { seg: 6 }); } b.lathe(0, 5, 0, [[1.6, 0], [1.35, 0.8], [0.7, 1.35], [0, 1.5]], 16, { ...T.glass, e: 1 }); }
    else { b.box(0, -1, 0, 9, 1.5, 6, S.stone); b.box(0, 0.5, 0, 7.4, 2, 4.4, S.plaster); for (const s of [0, 2]) for (let k = 0; k < 8; k++) { b.slab(s, 2.2, (k - 3.5) * 0.95, 0.5, 0.2, 2, 0.12, S.timber); if (k < 7) b.pane(s, 2.24, (k - 3) * 0.95, 0.75, 0.66, 1.4, S.paper); } b.sweep(0, 2.5, 0, 7.4, 4.4, 1, 1, S.blue, S.gold, { topW: 5.6, topD: 2.6, lift: 0.5, seg: 14 }); b.box(0, 3.4, 0, 5.2, 0.9, 2.3, S.plaster); b.curl(0, 4.3, 0, 5.2, 2.4, 1.7, 0.7, S.blue, S.gold, S.plaster, 14); b.box(0, 0.1, 3.3, 2.4, 0.3, 1, S.stone); for (const s of [-1, 1]) b.lathe(s * 3.6, 1.7, 2.9, [[0.1, 0], [0.3, 0.2], [0.3, 0.6], [0.1, 0.8]], 10, S.lantern); }
  } },
  ...[0, 1, 2].map((i): Def => ({ id: `energy-${i}`, level: 6, terra: 'Wind garden', sakura: 'Sun pavilion', note: 'Clean energy for every district.', height: 16, radius: 6, at: [{ x: -80, y: 5, z: -38 }, { x: -84, y: -1, z: 10 }, { x: -78, y: 8, z: -72 }][i], build: ({ b, r, terra }) => {
    islet(b, r, 6.5 + i, terra);
    if (terra) { for (const [x, z, h] of [[-2, 0, 12], [2.6, 2, 9.5]]) { b.lathe(x, 0, z, [[0.42, 0], [0.2, h]], 10, T.white); b.box(x, h - 0.2, z + 0.1, 0.5, 0.5, 1, T.white); } for (let k = 0; k < 4; k++) { const x = -3 + k * 1.7; b.quad([x, 0.4, -2.2], [x + 1.4, 0.4, -2.2], [x + 1.4, 1.5, -3.4], [x, 1.5, -3.4], T.solar); b.quad([x + 1.4, 0.38, -2.2], [x, 0.38, -2.2], [x, 1.48, -3.4], [x + 1.4, 1.48, -3.4], T.frame); } }
    else { b.box(0, -0.2, 0, 4, 0.6, 4, S.stone); shift(b, 0.4, () => pagodaTower(b, 2, 2.6, 5, S.ink, S.timber)); for (let s = 0; s < 4; s++) b.slab(s, 1.9, 0, 2.6, 1.6, 0.04, 1, { c: 0x25418a, r: 0.15, m: 0.4 }); b.ring(0, 9, 0, 1.5, 0.12, 26, S.gold, { tilt: 1.57 }); b.blob(0, 9, 0, 0.6, 0.6, 0.6, S.glow, { seg: 12 }); b.cyl(0, 5.4, 0, 0.1, 0.06, 2.4, 6, S.gold); }
    for (let k = 0; k < 5; k++) { const a = k * 1.3 + i; miniTree(b, Math.sin(a) * 4.6, 0, Math.cos(a) * 4.6, r.range(1.8, 2.8), terra ? T.dark : S.timber, terra ? leaf : bloom, r); }
  } })),
  { id: 'campus', level: 7, terra: 'Seedling research campus', sakura: 'Botanical laboratory', note: 'Long-term habits fund research.', height: 8, radius: 7, at: { u: 89.5, v: 69 }, build: ({ b, r, terra }) => {
    const domes: [number, number, number][] = [[-2.6, 0, 2.7], [2.2, -1.6, 2], [2, 2.4, 1.6]];
    b.box(0, -1.2, 0, 10.5, 1.3, 9, terra ? T.cream : S.stone);
    for (const [x, z, q] of domes) {
      b.cyl(x, 0, z, q, q, 0.5, 20, terra ? T.white : S.pearl); const g: Mat = terra ? { ...T.glass, e: 0.6 } : { ...S.glass, c: 0xf5cfe0, e: 0.65 };
      b.lathe(x, 0.5, z, Array.from({ length: 7 }, (_, i) => [q * 0.94 * Math.cos((i / 6) * 1.57), q * 1.05 * Math.sin((i / 6) * 1.57)] as [number, number]), 16, g);
      for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283, p = Array.from({ length: 7 }, (_, i) => [x + Math.sin(a) * q * 0.96 * Math.cos((i / 6) * 1.57), 0.5 + q * 1.07 * Math.sin((i / 6) * 1.57), z + Math.cos(a) * q * 0.96 * Math.cos((i / 6) * 1.57)] as V3); b.tube(p, 0.06, 4, terra ? T.white : S.gold); }
      if (!terra) b.sweep(x, 0.5 + q * 1.04, z, 0.7, 0.7, 0.6, 0.35, S.tile, S.gold, { topW: 0, lift: 0.2, seg: 6 });
    }
    b.box(0, 0, 0.2, 2.6, 1, 1, terra ? T.plank : S.plank); for (let k = 0; k < 6; k++) miniTree(b, r.range(-4.6, 4.6), 0.1, r.chance(0.5) ? 3.9 : -3.9, r.range(1.2, 1.9), terra ? T.dark : S.timber, terra ? leaf : bloom, r);
  } },
  { id: 'arcology', level: 8, terra: 'River arcology', sakura: 'Sanctuary of ten thousand petals', note: 'One building with room for a whole town.', height: 44, radius: 7, at: { u: 103, v: 69 }, build: ({ b, r, terra }) => {
    const H = 42;
    if (terra) {
      const R = (t: number) => 5.6 - 3.2 * Math.pow(t, 0.8) + 0.9 * Math.sin(t * 9) * (1 - t), n = 22;
      b.lathe(0, -1, 0, Array.from({ length: n + 1 }, (_, i) => [R(i / n) * 0.86, (i / n) * H] as [number, number]), 24, { ...T.glassBlue, e: 0.55 });
      for (let i = 1; i < n; i += 1) { const t = i / n, q = R(t), y = -1 + t * H, big = i % 4 === 0; b.lathe(0, y, 0, [[q * 0.84, 0], [q + (big ? 1.3 : 0.25), 0.12], [q + (big ? 1.3 : 0.25), 0.36], [q * 0.84, 0.36]], 26, big ? T.wood : T.white); if (big) for (let k = 0; k < 14; k++) { const a = (k / 14) * 6.283 + i; miniTree(b, Math.sin(a) * (q + 0.7), y + 0.34, Math.cos(a) * (q + 0.7), r.range(1.3, 2.1), T.dark, leaf, r); } }
      for (let k = 0; k < 8; k++) { const a0 = (k / 8) * 6.283; b.tube(Array.from({ length: 16 }, (_, i) => { const t = i / 15, a = a0 + t * 1.9, q = R(t) + 0.12; return [Math.sin(a) * q, -1 + t * H, Math.cos(a) * q] as V3; }), 0.16, 5, T.white); }
      b.lathe(0, H - 1, 0, [[2.4, 0], [3.2, 0.5], [3.2, 0.8], [0, 0.9]], 20, turfT); for (let k = 0; k < 9; k++) miniTree(b, Math.sin(k * 2.4) * (0.4 + k * 0.28), H - 0.2, Math.cos(k * 2.4) * (0.4 + k * 0.28), r.range(2.2, 3.4), T.dark, leaf, r);
    } else {
      b.box(0, -1.2, 0, 12, 2.6, 12, S.stone, { top: 0.88 }); for (let s = 0; s < 4; s++) b.slab(s, 5.2, 0, 0, 2.4, 1.2, 1.4, S.stone);
      shift(b, 1.4, () => pagodaTower(b, 7, 7.4, 30, S.blue, S.red));
      const y = 32; b.lathe(0, y, 0, [[1.2, 0], [0.5, 2], [0.3, 6]], 10, S.gold); for (let i = 0; i < 9; i++) b.ring(0, y + 2 + i * 0.55, 0, 1.1 - i * 0.08, 0.1, 18, S.gold); b.blob(0, y + 8, 0, 1.3, 1.3, 1.3, S.glow, { seg: 14 }); b.ring(0, y + 8, 0, 2.6, 0.12, 34, S.gold, { tilt: 0.4 });
      for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.283; miniTree(b, Math.sin(a) * 5.6, 1.2, Math.cos(a) * 5.6, 2.3, S.timber, bloom, r); }
    }
  } },
  ...[0, 1, 2, 3].map((i): Def => ({ id: `floating-${i}`, level: 9, terra: i ? 'Floating garden' : 'Cloud observatory', sakura: i ? 'Floating shrine' : 'Moon observatory', note: 'Held up by two sustained years.', height: 10, radius: 8, at: [{ x: 84, y: 24, z: -52 }, { x: -48, y: 40, z: -84 }, { x: 86, y: 14, z: 26 }, { x: 26, y: 48, z: -88 }][i], build: ({ b, r, terra }) => {
    const R = [9, 7, 6, 7.5][i]; islet(b, r, R, terra, 1.45);
    if (i === 0) { b.cyl(0, 0, 0, 3.2, 3, 2.2, 22, terra ? T.ivory : S.plaster); b.lathe(0, 2.2, 0, [[3.3, 0], [3.1, 1.4], [2, 2.7], [0, 3.2]], 20, terra ? T.white : S.pearl); b.box(0, 3.2, 1.9, 0.7, 2.2, 1.6, { ...T.glass, e: 0.9 }); b.beam([0, 3.6, 1], [0, 6.4, 4.2], 0.7, terra ? T.metal : S.gold); if (!terra) b.sweep(0, 2.1, 0, 5, 5, 0.6, 1, S.tile, S.gold, { topW: 5, topD: 5, lift: 0.5, seg: 12, rows: 2 }); }
    else if (terra) { b.lathe(0, 0, 0, [[2.6, 0], [2.3, 1.6], [1.3, 2.6], [0, 3]], 14, { ...T.glass, e: 0.8 }); for (let k = 0; k < 7; k++) { const a = k * 0.9; b.tube([[Math.sin(a) * 2.7, 0, Math.cos(a) * 2.7], [Math.sin(a) * 2.2, 1.9, Math.cos(a) * 2.2], [0, 3.2, 0]], 0.09, 5, T.wood); } }
    else { shift(b, 0.2, () => pagodaTower(b, 2 + (i % 2), 3, 6.5 + (i % 2) * 2, S.tile, S.red)); torii(b, 0, R * 0.62, 2.2, 2.6); }
    for (let k = 0; k < 9; k++) { const a = k * 0.72 + 0.4; if (!terra && Math.cos(a) > 0.8) continue; miniTree(b, Math.sin(a) * R * 0.74, 0, Math.cos(a) * R * 0.74, r.range(2.4, 4), terra ? T.dark : S.timber, terra ? leaf : bloom, r); }
    for (let k = 0; k < 7; k++) { const a = k * 0.9 + 0.2; b.beam([Math.sin(a) * R * 0.95, -0.4, Math.cos(a) * R * 0.95], [Math.sin(a) * R * 0.98, -r.range(2, 6), Math.cos(a) * R * 0.98], 0.13, terra ? T.leaf : S.moss); }
  } })),
  { id: 'elevator', level: 10, terra: 'Seed elevator', sakura: 'Celestial thread', note: 'A line from the plaza to orbit.', height: 120, radius: 3, at: { u: 52, v: 69 }, build: ({ b, terra }) => {
    const y0 = 25, y1 = 88, g: Mat = terra ? T.glow : S.glow, w: Mat = terra ? T.white : S.pearl;
    for (let k = 0; k < 3; k++) { const a = (k / 3) * 6.283; b.tube(Array.from({ length: 24 }, (_, i) => { const t = i / 23, q = 0.7 + 0.5 * Math.sin(t * 3.14); return [Math.sin(a + t * 5) * q, y0 + (y1 - y0) * t, Math.cos(a + t * 5) * q] as V3; }), 0.09, 5, k ? w : g); }
    for (let i = 1; i < 9; i++) { b.ring(0, y0 + i * 7, 0, 1.7, 0.12, 20, i % 2 ? g : w); }
    for (const [y, q] of [[52, 4.4], [70, 3.4]]) { b.lathe(0, y, 0, [[0.6, -1.4], [q, 0], [q, 0.5], [q * 0.7, 1.4], [0.6, 2.2]], 24, w); b.lathe(0, y, 0, [[q + 0.02, 0.12], [q + 0.02, 0.38]], 24, { ...g, e: 1 }); }
    b.ring(0, y1, 0, 44, 0.7, 110, w, { tilt: 0.16 }); b.ring(0, y1, 0, 41.8, 0.22, 120, g, { tilt: 0.16 }); for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.283, x = Math.cos(a) * 44, Z = Math.sin(a) * 44, y = y1 + Z * Math.sin(0.16), z = Z * Math.cos(0.16); b.box(x, y - 1.6, z, 3, 3.2, 3, terra ? (k % 2 ? T.wood : T.white) : k % 2 ? S.red : S.pearl, { bottom: true }); b.box(x, y + 1.6, z, 3.4, 0.4, 3.4, terra ? turfT : S.tile, { top: 0.5 }); b.beam([x * 0.985, y, z * 0.985], [0, y1 + (k % 2 ? 4 : -4), 0], 0.08, w); }
  } },
  { id: 'legacy', level: 12, terra: 'Legacy gate', sakura: 'Legacy gate', note: 'Five sustained years, drawn in light behind the city.', height: 60, radius: 90, at: { x: -78, y: 26, z: -90 }, build: ({ b, terra }) => {
    const g: Mat = terra ? T.glow : S.glow, au: Mat = { ...(terra ? T.gold : S.gold), e: 0.5 }, yaw = -0.86, up = Math.PI / 2;
    [[78, 1.1, au], [86, 0.45, g], [92, 0.3, g], [102, 0.7, au]].forEach(([R, r, m], i) => {
      b.ring(0, 0, 0, R as number, r as number, 180, m as Mat, { tilt: up, yaw: -yaw });
      const n = [5, 0, 24, 12][i]; for (let k = 0; k < n; k++) { const a = (k / n) * 6.283 + 1.571, X = Math.cos(a) * (R as number), Y = Math.sin(a) * (R as number), c = Math.cos(-yaw), sn = Math.sin(-yaw), q = i === 0 ? 4.2 : i === 2 ? 0.9 : 1.9; b.blob(X * c, Y, -X * sn, q, q, q, i === 2 ? au : g, { seg: i === 0 ? 14 : 8 }); if (i === 0) b.ring(X * c, Y, -X * sn, 6.4, 0.22, 34, au, { tilt: 0.5 + k, yaw: k }); }
    });
  } },
];

/** Offsets the current transform upward for a nested builder call. */
function shift(b: MeshBuilder, dy: number, f: () => void) { const k = b as unknown as { ty: number; sc: number }; k.ty += dy * k.sc; f(); k.ty -= dy * k.sc; }

export function buildCivic(b: MeshBuilder, warp: Warp, theme: ThemeId, level: number, levelDays: number[], seed: string): Landmark[] {
  const out: Landmark[] = [], terra = theme === 'terra';
  for (const d of DEFS) {
    if (d.level > level || (d.until && level > d.until)) continue;
    const s = 'u' in d.at ? { ...site(d.at.u, d.at.v, warp), y: heightAt(d.at.u, d.at.v, warp) } : { ...d.at, rot: 0 };
    b.at(s.x, s.y, s.z, d.id === 'station' ? 0 : s.rot).owner(d.level <= 1 ? -1 : (levelDays[d.level - 1] ?? -1), 'u' in d.at ? s.y : 1000 + s.y - 8);
    d.build({ b, r: new Rng(`${seed}:${d.id}`), terra });
    out.push({ id: d.id, name: terra ? d.terra : d.sakura, level: d.level, x: s.x, y: s.y, z: s.z, height: d.height, radius: d.radius, note: d.note });
  }
  return out;
}
export { torii, islet };
