import { KIND, type Mat, tint } from '@/engine/gen/mesh';
import { SAKURA as S } from '@/engine/gen/palettes';
import { type Archetype, type BuildCtx, planter, plinth, rail } from '@/engine/gen/parts';

/** Sakura builds with timber posts, paper screens and layered sweeping roofs. */
const roofOf = (c: BuildCtx) => c.r.pick([S.tile, S.tile, S.blue, S.ink]);
const bush: Mat = { ...S.blossom, k: KIND.leafB, s: 0.1 };

/** Paper screens between dark posts, on all four sides of a storey. */
function storey(c: BuildCtx, w: number, d: number, y: number, h: number, o: { wall?: Mat; bays?: number; open?: boolean; post?: Mat; lit?: number } = {}) {
  const { b, r } = c, wall = o.wall ?? S.plaster, post = o.post ?? S.timber;
  b.box(0, y, 0, w, h, d, wall);
  for (let side = 0; side < 4; side++) {
    const span = side % 2 ? d : w, off = (side % 2 ? w : d) / 2, n = o.bays ?? Math.max(2, Math.round(span / 0.75));
    b.slab(side, off - 0.02, 0, y, span + 0.06, h * 0.1, 0.07, post); b.slab(side, off - 0.02, 0, y + h * 0.88, span + 0.06, h * 0.12, 0.07, post);
    for (let i = 0; i <= n; i++) b.slab(side, off - 0.02, (i / n - 0.5) * span, y, 0.09, h, 0.08, post);
    for (let i = 0; i < n; i++) {
      if (!r.chance(o.open ? 0.95 : 0.7)) continue;
      const a = ((i + 0.5) / n - 0.5) * span, pw = (span / n) * 0.8, ph = h * (o.open ? 0.72 : 0.5), py = y + h * (o.open ? 0.12 : 0.32), lit = r.chance(o.lit ?? 0.72);
      b.pane(side, off + 0.02, a, py, pw, ph, { ...S.paper, e: lit ? 0.95 : 0.12 });
      b.slab(side, off + 0.01, a, py + ph * 0.5, pw, 0.03, 0.03, post); b.slab(side, off + 0.01, a, py, 0.03, ph, 0.03, post);
    }
  }
}
function lantern(b: BuildCtx['b'], x: number, y: number, z: number, s = 1, m: Mat = S.lantern) {
  b.box(x, y + 0.02 * s, z, 0.02, 0.16 * s, 0.02, S.dark);
  b.lathe(x, y - 0.24 * s, z, [[0.05 * s, 0], [0.1 * s, 0.05 * s], [0.115 * s, 0.13 * s], [0.1 * s, 0.21 * s], [0.05 * s, 0.26 * s]], 8, m);
}
function noren(c: BuildCtx, off: number, y: number, w: number, m: Mat) { const n = 4; for (let i = 0; i < n; i++) c.b.slab(0, off, ((i + 0.5) / n - 0.5) * w, y, (w / n) * 0.9, 0.3, 0.02, m); }
function spire(b: BuildCtx['b'], y: number, h: number) {
  b.box(0, y - 0.05, 0, 0.34, 0.16, 0.34, S.gold); b.cyl(0, y, 0, 0.045, 0.02, h, 6, S.gold);
  for (let i = 0; i < 5; i++) b.ring(0, y + h * (0.22 + i * 0.11), 0, 0.15 - i * 0.018, 0.025, 10, S.gold);
  b.blob(0, y + h, 0, 0.07, 0.1, 0.07, S.gold, { seg: 6 });
}

const minka: Archetype = { id: 'minka', build(c) {
  const { b, r, h } = c, w = r.range(2.1, 2.4), d = r.range(1.6, 1.85), wh = h * 0.5;
  plinth(b, w + 0.4, d + 0.4, S.stone); b.box(0, 0.16, 0, w + 0.3, 0.06, d + 0.3, S.plank);
  storey(c, w, d, 0.2, wh, { open: true });
  b.curl(0, 0.2 + wh, 0, w, d, h - wh, 0.42, roofOf(c), S.timber, S.plaster);
  lantern(b, w * 0.42, wh * 0.98, d / 2 + 0.24); noren(c, d / 2 + 0.05, wh * 0.72, 0.8, r.pick([S.noren, S.red, S.deepred]));
  for (let i = 0; i < 3; i++) b.box(-0.1 + r.range(-0.08, 0.08), 0.0, d / 2 + 0.45 + i * 0.22, 0.34, 0.06, 0.16, S.stone);
} };
const tea: Archetype = { id: 'tea-house', build(c) {
  const { b, r, h } = c, w = 1.9, wh = h * 0.46;
  plinth(b, w + 0.7, w + 0.7, S.stone); b.box(0, 0.16, 0, w + 0.55, 0.08, w + 0.55, S.plank); rail(b, w + 0.5, w + 0.5, 0.24, S.deepred, { h: 0.2, sides: [1, 2, 3] });
  storey(c, w - 0.1, w - 0.1, 0.24, wh, { open: true, lit: 0.9 });
  b.sweep(0, 0.24 + wh, 0, w - 0.1, w - 0.1, h - wh, 0.55, roofOf(c), S.timber, { topW: 0, lift: 0.36 });
  b.cyl(0, 0.2 + h, 0, 0.12, 0.05, 0.3, 6, S.gold); b.blob(0, 0.55 + h, 0, 0.1, 0.1, 0.1, S.gold, { seg: 6 });
  for (const s of [-1, 1]) lantern(b, s * 1.05, wh, 1.05, 1, r.chance(0.5) ? S.lantern : S.lamp);
} };
const machiya: Archetype = { id: 'machiya', build(c) {
  const { b, r, h } = c, w = 1.75, d = 2.4, f = h * 0.36;
  plinth(b, w + 0.2, d + 0.2, S.stone);
  storey(c, w, d, 0.16, f, { open: true, wall: S.plank });
  b.box(0, 0.16 + f, d / 2 + 0.2, w + 0.3, 0.07, 0.6, tint(S.tile, 0.9), { top: 0.94 });
  storey(c, w - 0.06, d - 0.2, 0.2 + f, f * 0.95, { wall: S.plaster });
  for (let i = 0; i < 9; i++) b.slab(0, (d - 0.2) / 2 + 0.05, (i / 8 - 0.5) * w * 0.85, 0.3 + f, 0.04, f * 0.7, 0.04, S.dark);
  b.curl(0, 0.2 + f * 1.95, 0, w, d - 0.2, h - f * 1.95, 0.34, roofOf(c), S.dark, S.plaster);
  noren(c, d / 2 + 0.06, f * 0.68, 1, r.pick([S.noren, S.red])); lantern(b, w * 0.44, f * 0.98, d / 2 + 0.42, 1.15);
} };
const ryokan: Archetype = { id: 'ryokan', build(c) {
  const { b, r, h } = c, w = 2.4, d = 2, f = h * 0.33, roof = roofOf(c);
  plinth(b, w + 0.4, d + 0.4, S.stone); b.box(0, 0.16, 0, w + 0.3, 0.07, d + 0.3, S.plank);
  storey(c, w, d, 0.2, f, { open: true });
  b.sweep(0, 0.2 + f, 0, w, d, 0.42, 0.42, roof, S.timber, { topW: w - 0.2, topD: d - 0.2, lift: 0.2, rows: 2 });
  const y = 0.62 + f; b.box(0, y - 0.06, 0, w + 0.24, 0.08, d + 0.24, S.plank); rail(b, w + 0.22, d + 0.22, y, S.deepred, { h: 0.24 });
  storey(c, w - 0.3, d - 0.3, y, f, { open: true });
  b.sweep(0, y + f, 0, w - 0.3, d - 0.3, Math.max(0.7, h - y - f + 0.2), 0.52, roof, S.timber, { lift: 0.34 });
  for (const x of [-1, 1]) lantern(b, x * 1.2, f, d / 2 + 0.32, 1.1); noren(c, d / 2 + 0.06, f * 0.7, 0.9, r.pick([S.red, S.noren]));
} };
const merchant: Archetype = { id: 'merchant-house', build(c) {
  const { b, r, h } = c, w = 2.55, d = 2.2, wall = r.pick([S.concrete, S.plaster, S.cream]), shop = Math.min(1.5, h * 0.24), n = Math.max(2, Math.round((h - shop - 1) / 1.35)), fh = (h - shop - 0.9) / n, roof = roofOf(c);
  plinth(b, w + 0.2, d + 0.2, S.stone);
  storey(c, w, d, 0.14, shop, { wall: S.plank, open: true, lit: 0.95 });
  b.sweep(0, 0.14 + shop, 0, w, d, 0.36, 0.42, roof, S.timber, { topW: w - 0.1, topD: d - 0.1, lift: 0.16, rows: 2 });
  const y = 0.44 + shop; b.box(0, y, 0, w - 0.12, n * fh, d - 0.12, wall);
  for (let i = 0; i < n; i++) for (let s = 0; s < 4; s++) for (let k = 0; k < 3; k++) { const span = s % 2 ? d : w, off = (s % 2 ? w : d) / 2 - 0.06, a = ((k + 0.5) / 3 - 0.5) * span * 0.9; b.slab(s, off - 0.02, a, y + i * fh + fh * 0.24, 0.56, fh * 0.56, 0.06, S.dark); b.pane(s, off + 0.05, a, y + i * fh + fh * 0.28, 0.46, fh * 0.48, r.chance(0.65) ? { ...S.paper, e: 0.9 } : S.glass); }
  b.box(0, y + n * fh, 0, w + 0.02, 0.12, d + 0.02, S.cream);
  if (r.chance(0.5)) b.sweep(0, y + n * fh + 0.1, 0, w - 0.2, d - 0.2, 0.85, 0.42, roof, S.timber, { lift: 0.28 });
  else { rail(b, w - 0.1, d - 0.1, y + n * fh + 0.1, S.dark, { h: 0.24, step: 0.4 }); b.box(0.5, y + n * fh + 0.1, -0.4, 0.8, 0.6, 0.7, S.concrete); b.blob(-0.6, y + n * fh + 0.36, 0.3, 0.34, 0.32, 0.34, bush, { seg: 8, bump: 0.2 }); }
  b.slab(1, w / 2 - 0.05, 0.6, y + 0.2, 0.34, n * fh * 0.7, 0.1, r.pick([S.red, S.noren, S.gold])); for (const x of [-1, 0, 1]) lantern(b, x * 0.9, shop * 1.02, d / 2 + 0.36);
} };
/** One tower grammar, from a three-roof watch tower to a slender five-storey pagoda. */
const pagoda = (id: string, tiers: number, wood: Mat): Archetype => ({ id, build(c) {
  const { b, h } = c, sp = h * (tiers > 3 ? 0.16 : 0.1), H = h - sp, roof = roofOf(c), f = H / tiers;
  plinth(b, 2.95, 2.95, S.stone); b.box(0, 0.16, 0, 2.6, 0.12, 2.6, S.stone);
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers, w = 2.05 - 0.75 * t, y = 0.26 + i * f, wall = f * 0.56, top = i === tiers - 1;
    storey(c, w, w, y, wall, { wall: S.plaster, post: wood, bays: 3, open: i === 0 });
    b.box(0, y + wall - 0.04, 0, w + 0.3, 0.12, w + 0.3, wood);
    if (i) rail(b, w + 0.36, w + 0.36, y, wood, { h: 0.18, step: 0.42 });
    b.sweep(0, y + wall + 0.04, 0, w, w, top ? f * 0.62 : f * 0.4, 0.56 - 0.12 * t, roof, wood, top ? { topW: 0, lift: 0.32 } : { topW: w - 0.32, topD: w - 0.32, lift: 0.3, rows: 3 });
    for (const x of [-1, 1]) lantern(b, x * (w / 2 + 0.42 - 0.1 * t), y + wall + 0.12, w / 2 + 0.42 - 0.1 * t, 0.7, S.lamp);
  }
  spire(b, 0.2 + H, sp);
} });
const modern: Archetype = { id: 'lattice-block', build(c) {
  const { b, r, h } = c, w = 2.35, d = 2.2, n = Math.max(5, Math.round((h - 1.4) / 1.3)), fh = (h - 1.4) / n, roof = roofOf(c);
  plinth(b, 2.8, 2.7, S.stone); b.box(0, 0.12, 0, w, n * fh, d, r.pick([S.concrete, S.cream, S.plaster]));
  for (let i = 0; i < n; i++) for (let s = 0; s < 4; s++) { const span = s % 2 ? d : w, off = (s % 2 ? w : d) / 2, y = 0.12 + i * fh; b.pane(s, off + 0.02, 0, y + fh * 0.2, span * 0.84, fh * 0.6, r.chance(0.6) ? { ...S.paper, e: r.range(0.5, 1) } : S.glass); for (let k = 0; k < 7; k++) b.slab(s, off, (k / 6 - 0.5) * span * 0.86, y + fh * 0.14, 0.05, fh * 0.72, 0.08, S.timber); }
  for (let i = 2; i < n; i += 3) b.sweep(0, 0.12 + i * fh, 0, w, d, 0.24, 0.34, roof, S.timber, { topW: w - 0.05, topD: d - 0.05, lift: 0.14, rows: 1, seg: 8 });
  const y = 0.12 + n * fh; b.box(0, y, 0, w + 0.14, 0.12, d + 0.14, S.dark); c.h = h - y; storey(c, 1.4, 1.3, y + 0.1, 0.62, { open: true }); b.sweep(0, y + 0.72, 0, 1.4, 1.3, 0.62, 0.38, roof, S.timber, { lift: 0.24 });
  planter(b, 0, y + 0.12, d / 2 - 0.12, 1.8, 0.18, S.timber, bush, r);
} };
const castle: Archetype = { id: 'castle-keep', build(c) {
  const { b, h } = c, roof = c.r.pick([S.tile, S.blue]), base = h * 0.12, tiers = 5, f = (h * 0.94 - base) / tiers;
  b.box(0, -1.3, 0, 3.05, 1.3 + base, 3.05, S.stone, { top: 0.82 });
  for (let k = 0; k < 14; k++) { const a = c.r.int(0, 3); b.slab(a, 1.28, c.r.range(-1, 1), c.r.range(0, base * 0.7), 0.4, 0.2, 0.05, tint(S.stone, c.r.range(0.8, 1.1))); }
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers, w = 2.35 - 1.05 * t, d = w * 0.92, y = base + i * f, wall = f * 0.6, top = i === tiers - 1;
    storey(c, w, d, y, wall, { wall: S.plaster, post: S.dark, bays: 4, lit: 0.8 });
    b.sweep(0, y + wall, 0, w, d, top ? f * 0.62 : f * 0.4, 0.42, roof, S.gold, top ? { lift: 0.3 } : { topW: w - 0.24, topD: d - 0.24, lift: 0.26, rows: 3 });
    if (!top && i % 2 === 0) for (const s of [1, -1]) { const z = s * (d / 2 + 0.2), yy = y + wall + 0.1; b.quad([-0.5 * s, yy, z], [0.5 * s, yy, z], [0, yy + 0.55, z], [0, yy + 0.55, z], S.plaster); b.beam([-0.62, yy - 0.05, z + s * 0.04], [0, yy + 0.62, z + s * 0.04], 0.12, roof); b.beam([0.62, yy - 0.05, z + s * 0.04], [0, yy + 0.62, z + s * 0.04], 0.12, roof); }
  }
  for (const s of [-1, 1]) b.box(s * 0.32, h * 0.965, 0, 0.12, 0.42, 0.1, S.gold, { top: 0.3 });
} };
const crown: Archetype = { id: 'crowned-tower', build(c) {
  const { b, r, h } = c, H = h * 0.78, n = Math.max(8, Math.round(H / 1.25)), fh = H / n, roof = roofOf(c);
  plinth(b, 2.9, 2.9, S.stone);
  for (let i = 0; i < n; i++) { const w = 2.15 - 0.5 * (i / n), y = 0.12 + i * fh; b.box(0, y, 0, w, fh - 0.08, w, { ...S.glass, e: r.range(0.15, 0.8) }); b.box(0, y + fh - 0.1, 0, w + 0.08, 0.1, w + 0.08, S.pearl); for (const x of [-1, 1]) for (const z of [-1, 1]) b.box((x * w) / 2, y, (z * w) / 2, 0.14, fh, 0.14, S.deepred); if (i % 4 === 3) b.sweep(0, y + fh - 0.05, 0, w, w, 0.3, 0.42, roof, S.timber, { topW: w - 0.1, topD: w - 0.1, lift: 0.24, rows: 2, seg: 8 }); }
  let y = 0.12 + H; for (let i = 0; i < 2; i++) { const w = 1.5 - i * 0.3; storey(c, w, w, y, h * 0.05, { open: true, post: S.red }); b.sweep(0, y + h * 0.05, 0, w, w, i ? h * 0.05 : h * 0.03, 0.42, roof, S.red, i ? { topW: 0, lift: 0.3 } : { topW: w - 0.3, topD: w - 0.3, lift: 0.26, rows: 2 }); y += h * 0.08; }
  spire(b, y, h * 0.08);
} };
const crystal: Archetype = { id: 'crystal-pagoda', build(c) {
  const { b, h } = c, H = h * 0.86, tiers = 7, f = H / tiers;
  plinth(b, 3, 3, S.stone); b.box(0, 0.16, 0, 2.8, 0.2, 2.8, S.pearl);
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers, R = 1.3 - 0.62 * t, y = 0.34 + i * f;
    b.lathe(0, y, 0, [[R * 0.72, 0], [R * 0.82, f * 0.3], [R * 0.7, f * 0.66]], 8, { ...S.glass, c: i % 2 ? 0xcfe9f6 : 0xf6c9da, e: 0.62 });
    for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283; b.beam([Math.sin(a) * R * 0.76, y, Math.cos(a) * R * 0.76], [Math.sin(a) * R * 0.74, y + f * 0.66, Math.cos(a) * R * 0.74], 0.07, S.pearl); }
    b.sweep(0, y + f * 0.62, 0, R * 1.25, R * 1.25, f * 0.4, 0.62 - 0.16 * t, i % 2 ? S.rose : S.pearl, S.gold, i === tiers - 1 ? { topW: 0, lift: 0.4 } : { topW: R * 1.1, topD: R * 1.1, lift: 0.4, rows: 3 });
    b.ring(0, y + f * 0.58, 0, R * 0.95, 0.035, 20, S.glow);
  }
  spire(b, 0.3 + H, h * 0.14); b.ring(0, H * 0.99 + h * 0.06, 0, 0.62, 0.04, 24, S.glow, { tilt: 0.35 }); b.ring(0, H * 0.7, 0, 1.5, 0.05, 30, S.gold, { tilt: -0.2 });
} };

export const SAKURA_ARCHETYPES: Record<number, Archetype[]> = {
  1: [minka, tea, machiya], 2: [ryokan, machiya, tea], 3: [merchant, ryokan, pagoda('two-roof-hall', 2, S.timber)], 4: [pagoda('watch-pagoda', 3, S.deepred), modern, merchant],
  5: [pagoda('five-storey-pagoda', 5, S.red), modern], 6: [castle, crown, pagoda('great-pagoda', 7, S.deepred)], 7: [crystal],
};
