import { KIND, type Mat, tint } from '@/engine/gen/mesh';
import { TERRA as T } from '@/engine/gen/palettes';
import { type Archetype, type BuildCtx, door, miniTree, planter, plinth, rail, windows } from '@/engine/gen/parts';

/** Terra builds with timber frames, turf, glass and terraces. Trees belong to the structure. */
const leafy: Mat = { ...T.leaf, k: KIND.leafA, s: 0.15 };
const turf: Mat = { ...T.moss, k: KIND.leafA };
const wallOf = (c: BuildCtx) => c.r.pick([T.ivory, T.cream, T.white, T.sage, T.ochre]);

function solar(c: BuildCtx, x: number, y: number, z: number, w: number, d: number, tilt: number) {
  const { b } = c, n = Math.max(1, Math.round(w / 0.5));
  for (let i = 0; i < n; i++) {
    const cx = x + ((i + 0.5) / n - 0.5) * w, hw = (w / n) * 0.45, y1 = y + d * tilt;
    b.quad([cx - hw, y, z + d / 2], [cx + hw, y, z + d / 2], [cx + hw, y1, z - d / 2], [cx - hw, y1, z - d / 2], T.solar);
    b.quad([cx + hw, y - 0.03, z + d / 2], [cx - hw, y - 0.03, z + d / 2], [cx - hw, y1 - 0.03, z - d / 2], [cx + hw, y1 - 0.03, z - d / 2], T.frame);
    b.beam([cx, y, z + d / 2 + 0.01], [cx, y1 + 0.01, z - d / 2], 0.025, T.frame);
  }
}

function terrace(c: BuildCtx, y: number, w: number, d: number, density = 1) {
  const { b, r } = c;
  b.box(0, y, 0, w, 0.1, d, T.cream);
  b.box(0, y + 0.1, 0, w * 0.86, 0.09, d * 0.86, turf);
  rail(b, w, d, y + 0.08, T.wood, { h: 0.2, step: 0.5 });
  const n = Math.round(4 * density * w * d * 0.3) + 1;
  for (let i = 0; i < n; i++) r.chance(0.45) ? miniTree(b, r.range(-0.36, 0.36) * w, y + 0.16, r.range(-0.36, 0.36) * d, r.range(0.6, 1.05), T.dark, leafy, r)
    : b.blob(r.range(-0.38, 0.38) * w, y + 0.24, r.range(-0.38, 0.38) * d, 0.16, 0.14, 0.16, tint(r.chance(0.25) ? T.flower2 : leafy, r.range(0.8, 1.15)), { seg: 5 });
}

const cottage: Archetype = { id: 'timber-cottage', build(c) {
  const { b, r, h } = c, w = r.range(2, 2.4), d = r.range(1.7, 2), rh = h * 0.42, wh = h - rh, wall = wallOf(c), roof = r.pick([T.clay, T.thatch, T.dark, T.teal]);
  plinth(b, w + 0.2, d + 0.2, T.rock);
  b.box(0, 0.1, 0, w, wh, d, wall);
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box((x * w) / 2, 0.1, (z * d) / 2, 0.12, wh, 0.12, T.dark);
  b.box(0, wh * 0.98, 0, w + 0.06, 0.1, d + 0.06, T.dark);
  windows(c, { w, d, y: 0.1, floors: h > 3 ? 2 : 1, fh: h > 3 ? wh / 2 : wh, bays: [2, 2], ww: 0.34, wh: 0.42, glass: T.glass, frame: T.white, lit: 0.8, sides: [1, 2, 3] });
  door(b, d / 2, -w * 0.18, 0.4, Math.min(0.85, wh * 0.72), T.dark, T.white);
  b.slab(0, d / 2 - 0.02, w * 0.26, wh * 0.42, 0.5, 0.5, 0.07, T.white); b.pane(0, d / 2 + 0.056, w * 0.26, wh * 0.42 + 0.05, 0.4, 0.4, { ...T.glass, e: 0.9 });
  b.gable(0, 0.1 + wh, 0, w, d, rh, 0.26, roof, tint(wall, 0.95));
  b.box(w * 0.28, 0.1 + wh + rh * 0.3, -d * 0.2, 0.26, rh * 0.95, 0.26, T.rock); b.box(w * 0.28, 0.1 + wh + rh * 1.2, -d * 0.2, 0.34, 0.08, 0.34, T.stone);
  b.box(-w * 0.18, 0.06, d / 2 + 0.24, 0.6, 0.08, 0.4, T.stone);
  planter(b, w * 0.26, 0.1, d / 2 + 0.2, 0.7, 0.2, T.wood, r.chance(0.5) ? T.flower : leafy, r);
} };

const burrow: Archetype = { id: 'turf-burrow', build(c) {
  const { b, r, h } = c, s = 1.25;
  plinth(b, 2.5, 2.4, T.rock, 0.06);
  b.blob(0, 0.05, -0.1, s, Math.min(h, 2.4) * 0.92, s, turf, { seg: 14, bump: 0.04, flatBottom: 0.1, low: 0.85 });
  b.box(0, 0, 0.86, 1.5, 1.12, 0.5, wallOf(c)); b.gable(0, 1.12, 0.86, 1.5, 0.5, 0.36, 0.14, T.wood, T.plank);
  b.lathe(0, 0.56, 1.1, [[0.36, 0], [0.36, 0.06]], 4, T.dark);
  door(b, 1.11, 0, 0.46, 0.8, r.pick([T.teal, T.clay, T.ochre]), T.dark);
  for (const x of [-0.52, 0.52]) { b.slab(0, 1.1, x, 0.42, 0.34, 0.36, 0.06, T.white); b.pane(0, 1.17, x, 0.46, 0.26, 0.28, { ...T.glass, e: 1 }); }
  b.cyl(0.5, Math.min(h, 2.4) * 0.7, -0.4, 0.12, 0.1, 0.55, 6, T.stone);
  for (let i = 0; i < 6; i++) { const a = r.range(0, 6.28); b.blob(Math.sin(a) * 0.8, 1.1 + r.range(0, 0.4), Math.cos(a) * 0.6 - 0.2, 0.1, 0.1, 0.1, r.pick([T.flower, T.flower2, leafy]), { seg: 5 }); }
} };

const aframe: Archetype = { id: 'a-frame', build(c) {
  const { b, r, h } = c, w = 1.9, d = 2.3, H = Math.min(h * 1.02, 4);
  plinth(b, w + 0.5, d + 0.3, T.stone);
  b.box(0, 0.14, d / 2 + 0.1, w + 0.4, 0.07, 0.7, T.plank);
  const roof = r.pick([T.dark, T.teal, T.clay]);
  // ridge runs front to back
  for (const s of [-1, 1]) {
    const e = [s * (w / 2 + 0.25), 0.1] as const, t = 0.1;
    const A: [number, number, number] = [e[0], e[1], d / 2 + 0.2], B: [number, number, number] = [e[0], e[1], -d / 2 - 0.1], C: [number, number, number] = [0, H, -d / 2 - 0.1], D: [number, number, number] = [0, H, d / 2 + 0.2];
    const o = (p: [number, number, number]): [number, number, number] => [p[0] + s * t, p[1] + t * 0.5, p[2]];
    if (s > 0) { b.quad(o(A), o(B), o(C), o(D), roof); b.quad(B, A, D, C, tint(roof, 0.6)); b.quad(A, o(A), o(D), D, T.wood); b.quad(o(B), B, C, o(C), T.wood); }
    else { b.quad(o(B), o(A), o(D), o(C), roof); b.quad(A, B, C, D, tint(roof, 0.6)); b.quad(o(A), A, D, o(D), T.wood); b.quad(B, o(B), o(C), C, T.wood); }
  }
  b.tri3([-w / 2 - 0.1, 0.14, d / 2], [w / 2 + 0.1, 0.14, d / 2], [0, H - 0.2, d / 2], T.plank);
  b.tri3([w / 2 + 0.1, 0.14, -d / 2], [-w / 2 - 0.1, 0.14, -d / 2], [0, H - 0.2, -d / 2], T.plank);
  b.quad([-0.7, 0.2, d / 2 + 0.02], [0.7, 0.2, d / 2 + 0.02], [0.32, H * 0.62, d / 2 + 0.02], [-0.32, H * 0.62, d / 2 + 0.02], { ...T.glass, e: 0.95 });
  for (const x of [-0.24, 0.24]) b.box(x, 0.2, d / 2 + 0.03, 0.05, H * 0.6, 0.05, T.dark);
  b.box(0, H * 0.34, d / 2 + 0.03, 1.1, 0.06, 0.05, T.dark);
  rail(b, w + 0.4, 0.7, 0.2, T.wood, { h: 0.24, sides: [1, 3] });
} };

const garden: Archetype = { id: 'garden-residence', build(c) {
  const { b, r, h } = c, w = 2.5, d = 2.2, body = h * 0.72, n = Math.max(2, Math.round(body / 1.5)), fh = body / n, wall = wallOf(c);
  plinth(b, w + 0.2, d + 0.3, T.stone);
  for (let i = 0; i < n; i++) {
    const sx = i % 2 ? 0.14 : -0.08;
    b.box(sx, 0.12 + i * fh, 0, w - 0.3, fh, d - 0.2, i ? wall : T.plank);
    b.box(sx, 0.12 + (i + 1) * fh - 0.06, 0, w - 0.1, 0.12, d, T.white);
  }
  windows(c, { w: w - 0.3, d: d - 0.2, y: 0.12, floors: n, fh, bays: [3, 2], ww: 0.4, wh: fh * 0.55, glass: T.glass, frame: T.dark, sides: [1, 2, 3] });
  windows(c, { w: w - 0.3, d: d - 0.2, y: 0.12 + fh, floors: n - 1, fh, bays: [2, 1], ww: 0.72, wh: fh * 0.7, glass: T.glass, frame: T.white, sides: [0], lit: 0.8 });
  for (let i = 1; i < n; i++) { const y = 0.12 + i * fh; b.box(0, y - 0.04, d / 2 + 0.16, w - 0.5, 0.08, 0.5, T.plank); planter(b, 0, y + 0.04, d / 2 + 0.34, w - 0.7, 0.16, T.wood, i % 2 ? leafy : T.flower, r); }
  door(b, (d - 0.2) / 2, 0, 0.5, fh * 0.7, T.teal, T.white);
  const y = 0.12 + body;
  if (r.chance(0.55)) { b.gable(0, y, 0, w - 0.1, d, h - body, 0.2, tint(T.clay, r.range(0.85, 1.1)), wall); solar(c, 0, y + 0.22, d * 0.3, w * 0.62, d * 0.36, (h - body) / (d / 2)); }
  else { terrace(c, y, w, d); b.box(-0.5, y, -0.4, 0.8, 0.7, 0.8, T.plank); solar(c, 0.5, y + 0.45, -0.3, 1, 0.8, 0.4); }
} };

const greenhouse: Archetype = { id: 'glasshouse-market', build(c) {
  const { b, r, h } = c, w = 2.6, d = 2, base = h * 0.45;
  plinth(b, w + 0.2, d + 0.2, T.stone);
  b.box(0, 0.12, 0, w, base, d, r.pick([T.plank, T.ivory, T.sage]));
  windows(c, { w, d, y: 0.12, floors: 1, fh: base, bays: [3, 2], ww: 0.6, wh: base * 0.62, glass: T.glass, frame: T.dark, lit: 0.9 });
  b.box(0, 0.12 + base, 0, w + 0.24, 0.12, d + 0.24, T.wood);
  const y = 0.24 + base, R = d / 2, seg = 8, H = h - base;
  for (let i = 0; i < seg; i++) { // glass vault
    const a0 = (i / seg) * Math.PI, a1 = ((i + 1) / seg) * Math.PI, p = (a: number, x: number): [number, number, number] => [x, y + Math.sin(a) * H * 0.86, Math.cos(a) * R];
    b.quad(p(a0, -w / 2), p(a0, w / 2), p(a1, w / 2), p(a1, -w / 2), { ...T.glass, e: 0.55 });
    for (let k = 0; k <= 4; k++) { const x = (k / 4 - 0.5) * w; b.beam(p(a0, x), p(a1, x), 0.06, T.white); }
  }
  for (const s of [1, -1]) for (let i = 0; i < seg / 2; i++) { const a0 = (i / seg) * Math.PI, a1 = ((i + 1) / seg) * Math.PI, q = (a: number, k: number): [number, number, number] => [(s * w) / 2, y + Math.sin(a) * H * 0.86, k * Math.cos(a) * R * s]; b.quad(q(a0, 1), q(a0, -1), q(a1, -1), q(a1, 1), { ...T.glass, e: 0.5 }); }
  for (let i = 0; i < 4; i++) b.box((i - 1.5) * 0.62, base * 0.72, d / 2 + 0.3, 0.56, 0.06, 0.62, i % 2 ? T.white : T.clay, { top: 0.96 });
  planter(b, -0.6, 0.12, d / 2 + 0.36, 0.9, 0.24, T.wood, T.flower, r); planter(b, 0.6, 0.12, d / 2 + 0.36, 0.9, 0.24, T.wood, T.flower2, r);
} };

const stacked: Archetype = { id: 'stacked-terraces', build(c) {
  const { b, r, h } = c, n = Math.max(3, Math.round(h / 1.7)), fh = (h - 0.4) / n;
  plinth(b, 2.85, 2.7, T.stone);
  let w = 2.75, d = 2.6;
  for (let i = 0; i < n; i++) {
    const y = 0.14 + i * fh, wall = i % 3 === 1 ? T.plank : i % 3 === 2 ? T.sage : T.ivory;
    b.box(0, y, 0, w - 0.35, fh, d - 0.35, wall);
    windows(c, { w: w - 0.35, d: d - 0.35, y, floors: 1, fh, bays: [3, 3], ww: 0.46, wh: fh * 0.58, glass: T.glass, frame: T.dark });
    if (i < n - 1) { const s = r.pick([0.3, 0.46]); b.box(0, y + fh - 0.05, 0, w, 0.13, d, T.white); for (const sd of [0, 1]) { const span = sd ? d : w; const at = (sd ? w : d) / 2 - 0.14; sd ? planter(b, at, y + fh + 0.08, 0, 0.18, span * 0.8, T.wood, leafy, r) : planter(b, 0, y + fh + 0.08, at, span * 0.8, 0.18, T.wood, i % 2 ? leafy : T.flower, r); } w -= s * 0.6; d -= s * 0.6; }
  }
  terrace(c, 0.14 + n * fh, w, d, 1.3);
} };

const sawtooth: Archetype = { id: 'sawtooth-workshop', build(c) {
  const { b, r, h } = c, w = 2.8, d = 2.5, body = h * 0.74, n = Math.max(2, Math.round(body / 1.8)), fh = body / n;
  plinth(b, w + 0.1, d + 0.1, T.stone);
  b.box(0, 0.12, 0, w, body, d, T.plank);
  for (let i = 0; i <= 6; i++) b.box((i / 6 - 0.5) * w, 0.12, d / 2 + 0.04, 0.09, body, 0.1, T.dark);
  for (let i = 1; i <= n; i++) b.box(0, 0.12 + i * fh - 0.08, 0, w + 0.16, 0.12, d + 0.16, T.ivory);
  windows(c, { w, d, y: 0.12, floors: n, fh, bays: [6, 5], ww: 0.34, wh: fh * 0.66, glass: T.glassBlue, frame: null, lit: 0.7 });
  const k = 3, y = 0.12 + body, H = h - body;
  for (let i = 0; i < k; i++) {
    const z1 = d / 2 - (i * d) / k, z0 = z1 - d / k;
    b.quad([-w / 2, y, z1], [w / 2, y, z1], [w / 2, y + H, z0], [-w / 2, y + H, z0], T.teal);
    b.quad([w / 2, y, z0], [-w / 2, y, z0], [-w / 2, y + H, z0], [w / 2, y + H, z0], { ...T.glass, e: 0.9 });
    b.tri3([w / 2, y, z1], [w / 2, y, z0], [w / 2, y + H, z0], T.plank); b.tri3([-w / 2, y, z0], [-w / 2, y, z1], [-w / 2, y + H, z0], T.plank);
    solar(c, 0, y + H * 0.12 + 0.05, (z0 + z1) / 2, w * 0.8, (d / k) * 0.72, H / (d / k));
  }
  b.box(-0.6, 0.12, d / 2 + 0.3, 1.3, 0.07, 0.6, T.stone); b.box(-0.6, fh * 0.8, d / 2 + 0.35, 1.5, 0.08, 0.7, T.ochre);
  planter(b, 0.85, 0.12, d / 2 + 0.24, 0.8, 0.22, T.wood, leafy, r);
} };

const rings: Archetype = { id: 'ring-commons', build(c) {
  const { b, r, h } = c, n = Math.max(4, Math.round(h / 1.5)), fh = (h - 0.7) / n, R = 1.08;
  plinth(b, 2.7, 2.7, T.stone, 0.1);
  b.cyl(0, 0.1, 0, R, R, n * fh, 18, { ...T.glass, e: 0.35 }, null);
  for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.283; b.box(Math.sin(a) * R, 0.1, Math.cos(a) * R, 0.09, n * fh, 0.09, T.wood, { rot: a }); }
  for (let i = 1; i <= n; i++) {
    const y = 0.1 + i * fh, q = R + 0.2 + 0.14 * Math.sin(i * 1.7 + c.count);
    b.lathe(0, y - 0.1, 0, [[R - 0.1, 0], [q, 0.02], [q, 0.13], [R - 0.1, 0.13]], 20, T.ivory);
    const m = 9; for (let k = 0; k < m; k++) { const a = (k / m) * 6.283 + i; if (r.chance(0.72)) b.blob(Math.sin(a) * (q - 0.1), y + 0.1, Math.cos(a) * (q - 0.1), 0.17, r.range(0.1, 0.2), 0.17, tint(leafy, r.range(0.8, 1.2)), { seg: 5 }); }
  }
  const y = 0.1 + n * fh; b.cyl(0, y, 0, R, R, 0.1, 18, T.cream, turf);
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; miniTree(b, Math.sin(a) * 0.6, y + 0.08, Math.cos(a) * 0.6, r.range(0.8, 1.2), T.dark, leafy, r); }
  b.lathe(0, y, 0, [[0.4, 0], [0.4, 0.3], [0.24, 0.52], [0, 0.6]], 10, { ...T.glass, e: 0.9 });
} };

const commons: Archetype = { id: 'timber-commons', build(c) {
  const { b, r, h } = c, w = 2.7, d = 2.4, n = Math.max(4, Math.round(h / 1.6)), fh = (h - 0.5) / n;
  plinth(b, w + 0.15, d + 0.2, T.stone);
  b.box(0, 0.12, 0, w - 0.3, n * fh, d - 0.3, T.white);
  for (let i = 0; i <= n; i++) b.box(0, 0.08 + i * fh, 0, w, 0.12, d, T.plank);
  for (const x of [-0.5, -0.17, 0.17, 0.5]) for (const z of [-1, 1]) b.box(x * (w - 0.1), 0.1, (z * (d - 0.08)) / 2, 0.1, n * fh, 0.1, T.wood);
  windows(c, { w: w - 0.3, d: d - 0.3, y: 0.16, floors: n, fh, bays: [3, 3], ww: 0.55, wh: fh * 0.68, glass: T.glass, frame: null });
  for (let i = 1; i < n; i++) for (const s of [0, 1, 2]) if (r.chance(0.62)) { const x = (s - 1) * 0.85, y = 0.2 + i * fh; planter(b, x, y, d / 2 - 0.08, 0.6, 0.16, T.wood, r.chance(0.3) ? T.flower : leafy, r); }
  terrace(c, 0.12 + n * fh, w, d, 1.2); solar(c, 0.3, 0.62 + n * fh, -0.4, 1.6, 0.9, 0.35);
} };

const vertical: Archetype = { id: 'vertical-forest', build(c) {
  const { b, r, h } = c, w = 2.1, d = 2.1, n = Math.max(6, Math.round(h / 1.45)), fh = h / n;
  plinth(b, 2.8, 2.8, T.stone);
  b.box(0, 0.1, 0, w, n * fh, d, T.ivory);
  windows(c, { w, d, y: 0.1, floors: n, fh, bays: [4, 4], ww: 0.36, wh: fh * 0.62, glass: T.glassBlue, frame: null, lit: 0.6 });
  for (let i = 1; i < n; i++) for (let side = 0; side < 4; side++) {
    if ((i + side + c.count) % 3 === 0) continue;
    const a = (((i * 7 + side * 3) % 5) / 5 - 0.4) * 0.9, len = r.range(0.9, 1.4), y = 0.1 + i * fh, off = 1.05;
    b.slab(side, off, a, y - 0.05, len, 0.1, 0.42, T.white);
    const px = side === 0 ? a : side === 1 ? off + 0.24 : side === 2 ? -a : -off - 0.24, pz = side === 0 ? off + 0.24 : side === 1 ? -a : side === 2 ? -off - 0.24 : a;
    if (r.chance(0.6)) miniTree(b, px, y, pz, r.range(0.95, 1.4), T.dark, leafy, r);
    const long = side % 2 === 0; for (const k of [-0.32, 0.32]) b.blob(px + (long ? k * len : 0), y + 0.12, pz + (long ? 0 : k * len), 0.2, 0.17, 0.2, tint(leafy, r.range(0.75, 1.2)), { seg: 5 });
  }
  terrace(c, 0.1 + n * fh, w + 0.2, d + 0.2, 1.8);
} };

const twist: Archetype = { id: 'twisting-tower', build(c) {
  const { b, r, h } = c, n = Math.max(7, Math.round(h / 1.2)), fh = h / n, tw = r.range(0.06, 0.12) * (r.chance(0.5) ? 1 : -1);
  plinth(b, 2.9, 2.9, T.stone);
  for (let i = 0; i < n; i++) {
    const t = i / n, s = 2.35 - 0.7 * t + 0.16 * Math.sin(t * 6), y = 0.1 + i * fh;
    b.box(0, y, 0, s * 0.88, fh - 0.1, s * 0.88, { ...T.glassBlue, e: r.range(0.1, 0.7) }, { rot: i * tw });
    b.box(0, y + fh - 0.12, 0, s, 0.12, s, i % 4 === 3 ? T.wood : T.white, { rot: i * tw });
    for (let q = 0; q < 4; q++) for (const k of [-0.5, -0.17, 0.17, 0.5]) { const a = i * tw + q * 1.5708, o = s * 0.445, l = k * s * 0.86; b.box(Math.sin(a) * o + Math.cos(a) * l, y, Math.cos(a) * o - Math.sin(a) * l, 0.07, fh - 0.1, 0.07, T.plank, { rot: a }); }
    if (i % 4 === 3) for (let k = 0; k < 4; k++) { const a = i * tw + k * 1.571 + 0.785; b.blob(Math.sin(a) * s * 0.62, y + fh + 0.06, Math.cos(a) * s * 0.62, 0.22, 0.2, 0.22, leafy, { seg: 6, bump: 0.1 }); }
  }
  const y = 0.1 + n * fh; b.cyl(0, y, 0, 0.75, 0.6, 0.25, 12, T.cream, turf); miniTree(b, 0.1, y + 0.2, 0.1, 1.8, T.dark, leafy, r); miniTree(b, -0.35, y + 0.2, -0.25, 1.1, T.dark, leafy, r);
} };

const lens: Archetype = { id: 'sky-garden-lens', build(c) {
  const { b, r, h } = c, n = Math.max(12, Math.round(h / 1.2)), H = h * 0.94;
  plinth(b, 2.95, 2.95, T.stone);
  const R = (t: number) => 1.18 + 0.3 * Math.sin(t * Math.PI * 0.95) - 0.62 * t * t;
  const pts = Array.from({ length: n + 1 }, (_, i) => [R(i / n), (i / n) * H] as [number, number]);
  b.lathe(0, 0.1, 0, pts, 20, { ...T.glassBlue, e: 0.42 });
  const gaps = [0.3, 0.62];
  for (let i = 0; i < 10; i++) for (const s of [1, -1]) { // diagrid
    let p: [number, number, number] | null = null;
    for (let k = 0; k <= n; k += 2) { const t = k / n, a = (i / 10) * 6.283 + s * t * 2.4, q = R(t) + 0.03, e: [number, number, number] = [Math.sin(a) * q, 0.1 + t * H, Math.cos(a) * q]; if (p) b.beam(p, e, 0.07, T.white); p = e; }
  }
  for (const g of gaps) { const y = 0.1 + g * H, q = R(g) + 0.34; b.cyl(0, y, 0, q, q + 0.04, 0.16, 20, T.wood, turf); for (let k = 0; k < 8; k++) { const a = k * 0.785 + g * 9; miniTree(b, Math.sin(a) * (q - 0.12), y + 0.14, Math.cos(a) * (q - 0.12), r.range(0.85, 1.25), T.dark, leafy, r); } }
  const y = 0.1 + H; b.cyl(0, y, 0, R(1), R(1) + 0.05, 0.15, 16, T.white, turf); for (let k = 0; k < 4; k++) miniTree(b, Math.sin(k * 1.57) * 0.4, y + 0.1, Math.cos(k * 1.57) * 0.4, 1.1, T.dark, leafy, r);
  b.cyl(0, y, 0, 0.05, 0.02, h * 0.12, 5, T.metal);
} };

const twins: Archetype = { id: 'bridged-twins', build(c) {
  const { b, r, h } = c;
  plinth(b, 2.95, 2.8, T.stone);
  for (const s of [-1, 1]) {
    const H = s < 0 ? h : h * 0.82, n = Math.round(H / 1.25), fh = H / n, w = 1.16, d = 2;
    b.box(s * 0.82, 0.1, 0, w, n * fh, d, T.ivory);
    for (let i = 0; i < n; i++) {
      const y = 0.1 + i * fh;
      for (const side of [0, 2]) b.pane(side, d / 2 + 0.02, side ? -s * 0.82 : s * 0.82, y + fh * 0.2, w * 0.82, fh * 0.6, { ...T.glassBlue, e: r.chance(0.6) ? r.range(0.4, 1) : 0.05 });
      b.box(s * (0.82 + w / 2 + 0.03), y + fh * 0.2, 0, 0.05, fh * 0.6, d * 0.84, { ...T.glass, e: r.range(0, 0.9) });
      if (i % 3 === 2) { b.box(s * 0.82, y + fh - 0.04, 0, w + 0.22, 0.1, d + 0.24, T.wood); planter(b, s * 0.82, y + fh + 0.06, d / 2 + 0.02, w * 0.9, 0.18, T.white, leafy, r); }
    }
    b.box(s * 0.82, 0.1 + n * fh, 0, w + 0.1, 0.14, d + 0.1, T.white); for (const z of [-0.6, 0, 0.6]) miniTree(b, s * 0.82, 0.2 + n * fh, z, r.range(1, 1.4), T.dark, leafy, r);
  }
  for (const t of [0.38, 0.66]) { b.box(0, h * t, 0, 0.7, 0.55, 1.1, { ...T.glass, e: 0.8 }); b.box(0, h * t - 0.1, 0, 0.9, 0.12, 1.3, T.wood); b.box(0, h * t + 0.55, 0, 0.9, 0.12, 1.3, turf); }
} };

const supertree: Archetype = { id: 'supertree-arcology', build(c) {
  const { b, r, h } = c;
  plinth(b, 2.95, 2.95, T.rock);
  b.lathe(0, 0.1, 0, [[1.35, 0], [0.9, h * 0.1], [0.62, h * 0.35], [0.56, h * 0.7], [0.9, h * 0.94]], 14, T.ivory, { ripple: (a) => 1 + 0.09 * Math.cos(a * 7) });
  for (let i = 0; i < 7; i++) { const a0 = (i / 7) * 6.283; const pts = Array.from({ length: 9 }, (_, k) => { const t = k / 8, a = a0 + t * 2.6, q = (t < 0.1 ? 1.2 : 0.62 + 0.5 * Math.pow(t, 6)) + 0.06; return [Math.sin(a) * q, 0.1 + t * h * 0.92, Math.cos(a) * q] as [number, number, number]; }); b.tube(pts, 0.07, 5, i % 2 ? leafy : T.wood); }
  const decks = [[0.34, 1.35], [0.55, 1.5], [0.76, 1.4], [0.95, 1.75]];
  decks.forEach(([t, q], k) => {
    const y = 0.1 + h * t;
    b.lathe(0, y - 0.5, 0, [[0.55, 0], [q * 0.8, 0.3], [q, 0.48], [q, 0.6], [q - 0.12, 0.6]], 20, T.white, { colors: [T.wood.c, T.wood.c, T.white.c, T.white.c, T.white.c] });
    b.cyl(0, y + 0.02, 0, q - 0.1, q - 0.1, 0.07, 20, turf, turf);
    b.lathe(0, y - 0.28, 0, [[q * 0.84, 0], [q * 0.94, 0.16]], 20, { ...T.glass, e: 1 });
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + k; miniTree(b, Math.sin(a) * (q - 0.28), y + 0.06, Math.cos(a) * (q - 0.28), r.range(0.8, 1.3), T.dark, leafy, r); }
  });
  const y = 0.1 + h * 0.95; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; b.beam([Math.sin(a) * 1.5, y, Math.cos(a) * 1.5], [Math.sin(a) * 0.5, y + h * 0.1, Math.cos(a) * 0.5], 0.05, T.frame); }
  b.ring(0, y + h * 0.1, 0, 0.5, 0.06, 16, T.glow); b.lathe(0, y, 0, [[0.5, 0], [0.42, 0.5], [0, 0.95]], 12, { ...T.glass, e: 1 });
} };

export const TERRA_ARCHETYPES: Record<number, Archetype[]> = {
  1: [cottage, burrow, aframe], 2: [garden, greenhouse, cottage], 3: [stacked, sawtooth, garden], 4: [rings, commons, stacked], 5: [vertical, twist, rings], 6: [lens, twins, vertical], 7: [supertree],
};
