import { KIND, type Mat, type MeshArrays, MeshBuilder, tint, type V3 } from './mesh';
import { SAKURA as S, TERRA as T } from './palettes';
import type { ThemeId } from '@/types';

/** Instanced things: trees and small street furniture. Unit scale, origin at ground level. */
export type PropId = 'treeA' | 'treeB' | 'treeC' | 'treeD' | 'bush' | 'flowers' | 'rock' | 'grass' | 'lamp' | 'bench' | 'stake';
export const PROP_IDS: PropId[] = ['treeA', 'treeB', 'treeC', 'treeD', 'bush', 'flowers', 'rock', 'grass', 'lamp', 'bench', 'stake'];

const leafA = (c: number, s = 0.35): Mat => ({ c, r: 0.95, k: KIND.leafA, s });
const leafB = (c: number, s = 0.35): Mat => ({ c, r: 0.95, k: KIND.leafB, s });

function branches(b: MeshBuilder, m: Mat, h: number, spread: number, n: number, t = 0.13) {
  b.lathe(0, -0.3, 0, [[t * 1.7, 0], [t, 0.45], [t * 0.75, h + 0.3]], 7, m, { ripple: (a) => 1 + 0.12 * Math.cos(a * 4) });
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + 0.5; b.beam([0, h * 0.72, 0], [Math.sin(a) * spread, h + spread * 0.72, Math.cos(a) * spread], t * 0.8, m); }
}
/** A pom-pom crown: a few overlapping knobbly blobs. */
function crown(b: MeshBuilder, m: Mat, y: number, R: number, seg: number, seed: number, flat = 0.82) {
  b.blob(0, y, 0, R, R * flat, R, m, { seg, bump: 0.13, seed });
  const n = 6;
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + seed, q = R * 0.62, k = 0.56 + 0.12 * Math.sin(i * 2.7 + seed); b.blob(Math.sin(a) * q, y + R * (0.08 + 0.22 * Math.sin(i * 1.9 + seed)), Math.cos(a) * q, R * k, R * k * 0.86, R * k, tint(m, 0.94 + 0.12 * ((i * 5) % 3) / 2), { seg: Math.max(6, seg - 3), bump: 0.18, seed: seed + i * 1.3 }); }
}

const terra: Record<PropId, (b: MeshBuilder, d: number) => void> = {
  treeA: (b, d) => { branches(b, T.dark, 1.5, 0.6, 4); crown(b, leafA(0x5fae3f), 2.65, 1.15, 9 + d * 3, 1); },
  treeB: (b, d) => { // spruce
    b.cyl(0, -0.3, 0, 0.17, 0.1, 1.2, 6, T.dark, null);
    for (let i = 0; i < 5; i++) { const y = 0.62 + i * 0.62, q = 1.08 - i * 0.19; b.lathe(0, y, 0, [[q * 0.2, -0.02], [q, -0.14], [q * 0.62, 0.38], [q * 0.12, 1.02]], 9 + d * 2, { c: i % 2 ? 0x2f7d4a : 0x276b45, r: 1, s: 0.18 }, { ripple: (a, k) => (k === 1 ? 1 + 0.13 * Math.cos(a * 7 + i) : 1), colors: [0x1c4f37, 0x2c7547, 0x35875a, 0x4a9a5a] }); }
  },
  treeC: (b, d) => { branches(b, { c: 0xe9e4d6, r: 0.9 }, 1.3, 0.25, 3, 0.09); for (let i = 0; i < 3; i++) b.blob(0.08 * (i - 1), 1.9 + i * 0.72, 0.06 * (1 - i), 0.62 - i * 0.12, 0.66, 0.62 - i * 0.12, leafB(0x9cc23c), { seg: 8 + d * 2, bump: 0.14, seed: i * 2 }); },
  treeD: (b, d) => { branches(b, T.dark, 1.15, 0.95, 6, 0.2); for (let i = 0; i < 6; i++) { const a = i * 1.047; crownSmall(b, leafA(0x6cb53f), Math.sin(a) * 1.02, 2.15 + (i % 2) * 0.22, Math.cos(a) * 1.02, 0.78, d, i); } crownSmall(b, leafA(0x78c247), 0, 2.85, 0, 1.0, d, 7); },
  bush: (b) => { b.blob(0, 0.2, 0, 0.36, 0.3, 0.34, leafA(0x66ad3e, 0.1), { seg: 7, bump: 0.18, seed: 2 }); b.blob(0.3, 0.15, 0.12, 0.24, 0.22, 0.24, leafA(0x7cc04a, 0.1), { seg: 6, bump: 0.18, seed: 5 }); },
  flowers: (b) => { for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 0.12 + 0.055 * i; const m = [T.flower, T.flower2, T.white][i % 3]; b.box(Math.sin(a) * q, 0, Math.cos(a) * q, 0.025, 0.2, 0.025, T.leaf); b.blob(Math.sin(a) * q, 0.23, Math.cos(a) * q, 0.07, 0.05, 0.07, m, { seg: 5 }); } },
  rock: (b) => { b.blob(0, 0.08, 0, 0.42, 0.3, 0.34, T.rock, { seg: 6, bump: 0.22, seed: 3, low: 0.6 }); b.blob(0.36, 0.04, 0.14, 0.2, 0.16, 0.2, T.stone, { seg: 5, bump: 0.2, seed: 6 }); },
  grass: (b) => { for (let i = 0; i < 7; i++) { const a = i * 0.9, x = Math.sin(a) * 0.14, z = Math.cos(a) * 0.14, h = 0.24 + 0.1 * ((i * 3) % 4) / 3; const m = leafA(i % 2 ? 0x7cc04a : 0x92d055, 0.5); const p: V3 = [x * 1.9, h, z * 1.9]; b.quad([x - 0.035, 0, z], [x + 0.035, 0, z], p, p, m); b.quad([x + 0.035, 0, z], [x - 0.035, 0, z], p, p, m); } },
  lamp: (b) => { b.cyl(0, -0.1, 0, 0.07, 0.04, 1.75, 6, T.wood, null); b.tube([[0, 1.6, 0], [0, 1.85, 0.08], [0, 1.92, 0.26], [0, 1.86, 0.42]], 0.028, 5, T.wood); b.lathe(0, 1.62, 0.44, [[0.02, 0], [0.12, 0.05], [0.14, 0.16], [0.05, 0.25]], 8, { ...T.warm, e: 1 }); b.blob(0, 0.06, 0, 0.16, 0.12, 0.16, leafA(0x66ad3e, 0), { seg: 5 }); },
  bench: (b) => { b.box(0, 0.2, 0, 0.7, 0.05, 0.24, T.plank); b.box(0, 0.28, -0.12, 0.7, 0.18, 0.04, T.plank); for (const s of [-1, 1]) b.box(s * 0.28, 0, 0, 0.06, 0.2, 0.22, T.stone); },
  stake: (b) => { b.box(0, 0, 0, 0.05, 0.34, 0.05, T.plank); b.box(0, 0.24, 0.03, 0.2, 0.1, 0.02, T.white); },
};
function crownSmall(b: MeshBuilder, m: Mat, x: number, y: number, z: number, r: number, d: number, seed: number) { b.blob(x, y, z, r, r * 0.78, r, m, { seg: 7 + d * 2, bump: 0.15, seed }); }

const petal = (c: number, s = 0.35) => leafA(c, s);
const sakura: Record<PropId, (b: MeshBuilder, d: number) => void> = {
  treeA: (b, d) => { branches(b, S.timber, 1.35, 0.85, 5, 0.15); crown(b, petal(0xffa3bd), 2.55, 1.3, 10 + d * 3, 1, 0.84); },
  treeB: (b, d) => { // niwaki pine: bent trunk with cloud pads
    b.tube([[0, -0.3, 0], [0.16, 0.6, 0.05], [-0.12, 1.2, 0], [0.18, 1.9, -0.05], [0.05, 2.4, 0]], 0.11, 6, S.timber);
    const pads: [number, number, number, number][] = [[0.75, 1.15, 0.15, 0.62], [-0.72, 1.55, -0.12, 0.6], [0.5, 2.0, -0.35, 0.56], [-0.2, 2.25, 0.42, 0.5], [0.08, 2.7, 0, 0.62]];
    pads.forEach(([x, y, z, q], i) => { b.beam([0.02, y - 0.25, 0], [x, y, z], 0.08, S.timber); b.blob(x, y + 0.05, z, q, q * 0.42, q * 0.9, { ...S.pine, s: 0.15 }, { seg: 8 + d * 2, bump: 0.16, seed: i, low: 0.55 }); });
  },
  treeC: (b) => { // bamboo
    for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 0.12 + 0.07 * i, x = Math.sin(a) * q, z = Math.cos(a) * q, h = 2.5 + ((i * 7) % 5) * 0.28, l = 0.16 * Math.sin(i); for (let k = 0; k < 4; k++) b.beam([x + l * (k / 4) ** 2, (h * k) / 4, z], [x + l * ((k + 1) / 4) ** 2, (h * (k + 1)) / 4 - 0.03, z], 0.065, tint(S.bamboo, k % 2 ? 0.92 : 1.05)); for (let k = 0; k < 4; k++) b.blob(x + l + 0.14 * Math.sin(k * 2 + i), h * 0.62 + k * 0.3, z + 0.14 * Math.cos(k * 2 + i), 0.27, 0.13, 0.27, { c: k % 2 ? 0x86bf5a : 0x9fd06a, r: 1, s: 0.5 }, { seg: 5, bump: 0.2, seed: k + i }); }
  },
  treeD: (b, d) => { branches(b, S.timber, 1.1, 1.05, 6, 0.21); for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3; crownSmall(b, petal(i % 2 ? 0xffb4c9 : 0xff93b1), Math.sin(a) * 1.12, 2.1 + (i % 2) * 0.3, Math.cos(a) * 1.12, 0.84, d, i); } crownSmall(b, petal(0xffc4d4), 0, 2.95, 0, 1.12, d, 8); },
  bush: (b) => { b.blob(0, 0.2, 0, 0.36, 0.3, 0.34, leafB(0xf58db0, 0.1), { seg: 8, bump: 0.24, seed: 2 }); b.blob(0.3, 0.16, 0.12, 0.25, 0.22, 0.25, { c: 0x6fae52, r: 1 }, { seg: 6, bump: 0.18, seed: 5 }); },
  flowers: (b) => { for (let i = 0; i < 8; i++) { const a = i * 2.4, q = 0.1 + 0.06 * i; b.blob(Math.sin(a) * q, 0.05 + 0.03 * (i % 3), Math.cos(a) * q, 0.09, 0.06, 0.09, [S.blossom, S.pearl, { c: 0xc9a5ec, r: 1 }][i % 3], { seg: 5 }); } },
  rock: (b) => { b.blob(0, 0.08, 0, 0.42, 0.34, 0.34, S.stone, { seg: 6, bump: 0.2, seed: 3, low: 0.55 }); b.blob(-0.1, 0.28, 0, 0.26, 0.08, 0.24, S.moss, { seg: 6 }); },
  grass: (b) => { for (let i = 0; i < 6; i++) { const a = i * 1.05, x = Math.sin(a) * 0.12, z = Math.cos(a) * 0.12, h = 0.2 + 0.08 * (i % 3); const m = leafB(0x9cc56a, 0.5); const p: V3 = [x * 2, h, z * 2]; b.quad([x - 0.03, 0, z], [x + 0.03, 0, z], p, p, { ...m, k: 0 }); b.quad([x + 0.03, 0, z], [x - 0.03, 0, z], p, p, { ...m, k: 0 }); } },
  lamp: (b) => { // stone lantern
    b.box(0, -0.1, 0, 0.36, 0.2, 0.36, S.stone); b.cyl(0, 0.1, 0, 0.1, 0.08, 0.62, 8, S.stone, null); b.box(0, 0.7, 0, 0.34, 0.08, 0.34, S.stone); b.box(0, 0.78, 0, 0.22, 0.24, 0.22, S.lamp);
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(x * 0.11, 0.78, z * 0.11, 0.05, 0.24, 0.05, S.stone); b.sweep(0, 1.02, 0, 0.26, 0.26, 0.2, 0.12, S.stone, S.stone, { topW: 0, lift: 0.07, seg: 2, rows: 2, ribs: false }); b.blob(0, 1.27, 0, 0.05, 0.07, 0.05, S.stone, { seg: 5 });
  },
  bench: (b) => { b.box(0, 0.2, 0, 0.8, 0.06, 0.3, S.plank); b.box(0, 0.26, 0, 0.7, 0.02, 0.24, S.red); for (const s of [-1, 1]) b.box(s * 0.3, 0, 0, 0.06, 0.2, 0.26, S.timber); },
  stake: (b) => { b.box(0, 0, 0, 0.05, 0.32, 0.05, S.timber); b.box(0, 0.22, 0.03, 0.09, 0.16, 0.02, S.red); },
};

export function buildProps(theme: ThemeId, detail: number): Record<PropId, MeshArrays> {
  const src = theme === 'terra' ? terra : sakura;
  return Object.fromEntries(PROP_IDS.map((id) => { const b = new MeshBuilder(); src[id](b, detail); return [id, b.finish()]; })) as Record<PropId, MeshArrays>;
}

/* ---------- things that move ---------- */
export type MoverId = 'car' | 'train' | 'boat' | 'flyer' | 'walker';
export function buildMovers(theme: ThemeId): Record<MoverId, MeshArrays> {
  const t = theme === 'terra';
  const make = (f: (b: MeshBuilder) => void) => { const b = new MeshBuilder(); f(b); return b.finish(); };
  // Everything faces +z.
  return {
    car: make((b) => {
      const body: Mat = { c: 0xffffff, r: 0.35, m: 0.1 }; const g: Mat = t ? { ...T.glass, e: 0.3 } : { ...S.glass, e: 0.3 };
      b.box(0, 0.13, 0, 0.56, 0.24, 1.12, body, { top: 0.96 }); b.box(0, 0.37, -0.06, 0.5, 0.24, 0.66, g, { top: 0.8 }); b.box(0, 0.6, -0.06, 0.4, 0.04, 0.52, body);
      for (const x of [-0.27, 0.27]) for (const z of [-0.34, 0.34]) b.blob(x, 0.13, z, 0.06, 0.13, 0.13, { c: 0x2b2b33, r: 0.8 }, { seg: 7 });
      for (const x of [-0.17, 0.17]) { b.pane(0, 0.567, x, 0.22, 0.12, 0.08, { c: 0xfff3cf, e: 1 }); b.pane(2, 0.567, x, 0.22, 0.12, 0.08, { c: 0xff5040, e: 0.8 }); }
    }),
    train: make((b) => {
      const a: Mat = t ? T.white : S.pearl, s: Mat = t ? T.teal : S.red;
      b.box(0, 0.1, 0, 0.84, 0.78, 3.3, a, { top: 0.9 }); b.box(0, 0.3, 0, 0.88, 0.1, 3.32, s); b.box(0, 0.86, 0, 0.6, 0.08, 3, t ? T.moss : S.tile); b.box(0, 0, 0, 0.6, 0.12, 2.8, { c: 0x4a4a55, r: 0.6 });
      for (const side of [1, 3]) for (let i = 0; i < 6; i++) b.pane(side, 0.435, (i - 2.5) * 0.5, 0.46, 0.38, 0.26, t ? { ...T.glass, e: 1 } : { ...S.paper, e: 1 });
      for (const side of [0, 2]) b.pane(side, 1.64, 0, 0.44, 0.56, 0.3, { ...(t ? T.glass : S.glass), e: 1 });
    }),
    boat: make((b) => {
      const w = t ? T.wood : S.plank, n = 8, P = (i: number, y: number, k: number): V3 => { const q = (i / n) * 2 - 1; return [0.42 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(q), 2.6))) * k, y + 0.22 * q * q * (y > 0 ? 1 : 0.4), q * 1.25]; };
      for (const s of [1, -1]) for (let i = 0; i < n; i++) { const A = P(i, -0.12, 0.55 * s), B = P(i + 1, -0.12, 0.55 * s), C = P(i + 1, 0.2, s), D = P(i, 0.2, s); if (s > 0) { b.quad(B, A, D, C, w); b.quad(A, B, C, D, tint(w, 0.6)); } else { b.quad(A, B, C, D, w); b.quad(B, A, D, C, tint(w, 0.6)); } b.beam(D, C, 0.06, tint(w, 0.75)); }
      b.box(0, 0.0, 0, 0.5, 0.03, 1.7, tint(w, 1.1)); for (const z of [-0.5, 0.45]) b.box(0, 0.13, z, 0.7, 0.04, 0.2, w);
      if (t) { b.box(0, 0.05, -0.1, 0.03, 1.5, 0.03, T.wood); b.quad([0, 0.3, -0.05], [0, 0.3, 0.85], [0, 1.45, -0.05], [0, 1.45, -0.05], T.white); b.quad([0, 0.3, 0.85], [0, 0.3, -0.05], [0, 1.45, -0.05], [0, 1.45, -0.05], T.white); }
      else { b.sweep(0, 0.72, -0.1, 0.5, 0.8, 0.24, 0.14, S.tile, S.timber, { topW: 0, topD: 0.5, lift: 0.08, seg: 4, rows: 2 }); for (const x of [-0.24, 0.24]) for (const z of [-0.45, 0.25]) b.box(x, 0.1, z, 0.04, 0.62, 0.04, S.timber); b.box(0, 0.5, 0.34, 0.1, 0.16, 0.1, S.lantern); }
    }),
    flyer: make((b) => {
      if (t) { b.blob(0, 0, 0, 0.7, 0.62, 1.7, T.white, { seg: 12 }); b.ring(0, 0, 0, 0.7, 0.05, 16, T.wood, { tilt: 1.57 }); b.box(0, -0.86, 0.1, 0.4, 0.3, 1, T.plank); b.pane(1, 0.21, -0.1, -0.76, 0.8, 0.14, T.warm); b.pane(3, 0.21, 0.1, -0.76, 0.8, 0.14, T.warm); for (const s of [-1, 1]) { b.box(s * 0.5, -0.06, -1.35, 0.7, 0.05, 0.5, T.leaf); b.box(0, s * 0.45 - 0.2, -1.4, 0.05, 0.45, 0.5, T.leaf); } }
      else { b.lathe(0, -0.7, 0, [[0.3, 0], [0.72, 0.3], [0.85, 0.8], [0.72, 1.3], [0.3, 1.6]], 12, S.lantern, { ripple: (a) => 1 + 0.03 * Math.cos(a * 12) }); b.sweep(0, 0.92, 0, 0.7, 0.7, 0.3, 0.3, S.tile, S.gold, { topW: 0, lift: 0.14, seg: 4, rows: 2 }); b.box(0, -0.86, 0, 0.5, 0.16, 0.5, S.dark); for (let i = 0; i < 4; i++) b.box(0.12 * (i - 1.5), -1.3, 0, 0.04, 0.46, 0.04, S.gold); }
    }),
    walker: make((b) => { b.cyl(0, 0, 0, 0.1, 0.075, 0.34, 6, { c: 0xffffff, r: 0.9 }); b.blob(0, 0.43, 0, 0.075, 0.085, 0.075, { c: 0xf2c39b, r: 0.9 }, { seg: 6 }); if (!t) b.lathe(0, 0.47, 0, [[0.15, 0], [0, 0.1]], 8, { c: 0xe8c27a, r: 1 }); else b.blob(0, 0.48, -0.01, 0.085, 0.06, 0.085, T.dark, { seg: 6 }); }),
  };
}
