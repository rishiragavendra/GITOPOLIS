import type { Rng } from '@/lib/random';
import { type Mat, type MeshBuilder, tint } from './mesh';

export interface BuildCtx { b: MeshBuilder; r: Rng; h: number; count: number; detail: number }
export type Archetype = { id: string; build: (c: BuildCtx) => void };

/** Reaches below ground so a building never floats on a slope. */
export const plinth = (b: MeshBuilder, w: number, d: number, m: Mat, top = 0.16) => b.box(0, -1.3, 0, w, 1.3 + top, d, m);

export interface WindowSpec { w: number; d: number; y: number; floors: number; fh: number; bays: [number, number]; ww: number; wh: number; glass: Mat; frame: Mat | null; lit?: number; sides?: number[]; sill?: number; x?: number; z?: number }
/** Rows of framed windows on each side. A seeded share of them light up at night. */
export function windows({ b, r }: BuildCtx, s: WindowSpec) {
  for (const side of s.sides ?? [0, 1, 2, 3]) {
    const even = side % 2 === 0, span = even ? s.w : s.d, off = (even ? s.d : s.w) / 2, n = s.bays[even ? 0 : 1];
    for (let f = 0; f < s.floors; f++) for (let k = 0; k < n; k++) {
      const a = ((k + 0.5) / n - 0.5) * span * 0.94, y = s.y + f * s.fh + (s.sill ?? (s.fh - s.wh) * 0.5);
      const lit = r.chance(s.lit ?? 0.55);
      const glass = { ...tint(s.glass, r.range(0.86, 1.1)), e: lit ? r.range(0.55, 1) : 0.04 };
      if (s.frame) b.slab(side, off - 0.02, a, y - 0.05, s.ww + 0.1, s.wh + 0.1, 0.07, s.frame);
      b.pane(side, off + 0.056, a, y, s.ww, s.wh, glass);
    }
  }
}

export function door(b: MeshBuilder, off: number, along: number, w: number, h: number, wood: Mat, frame: Mat, side = 0) {
  b.slab(side, off - 0.02, along, 0.1, w + 0.14, h + 0.1, 0.07, frame);
  b.slab(side, off + 0.03, along, 0.1, w, h, 0.04, wood);
}

export function rail(b: MeshBuilder, w: number, d: number, y: number, m: Mat, o: { h?: number; step?: number; sides?: number[]; panel?: Mat } = {}) {
  const h = o.h ?? 0.26;
  for (const side of o.sides ?? [0, 1, 2, 3]) {
    const span = side % 2 ? d : w, off = (side % 2 ? w : d) / 2 - 0.04;
    b.slab(side, off, 0, y + h, span, 0.05, 0.05, m);
    if (o.panel) b.slab(side, off, 0, y + 0.03, span, h - 0.06, 0.03, o.panel);
    const n = Math.max(2, Math.round(span / (o.step ?? 0.34)));
    for (let i = 0; i <= n; i++) b.slab(side, off, (i / n - 0.5) * span * 0.98, y, 0.045, h, 0.05, m);
  }
}

export function planter(b: MeshBuilder, x: number, y: number, z: number, w: number, d: number, pot: Mat, leaf: Mat, r: Rng, detail = 1) {
  b.box(x, y, z, w, 0.14, d, pot);
  const long = Math.max(w, d), n = Math.max(1, Math.round(long / 0.34));
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) / n - 0.5) * long * 0.92, s = r.range(0.13, 0.2);
    b.blob(x + (w >= d ? t : 0), y + 0.2, z + (w >= d ? 0 : t), s, s * r.range(0.8, 1.15), s, tint(leaf, r.range(0.85, 1.15)), { seg: detail > 1 ? 6 : 5 });
  }
}

export function miniTree(b: MeshBuilder, x: number, y: number, z: number, s: number, trunk: Mat, leaf: Mat, r: Rng) {
  b.cyl(x, y, z, 0.05 * s, 0.035 * s, 0.5 * s, 5, trunk, null);
  b.blob(x, y + 0.72 * s, z, 0.34 * s, 0.36 * s, 0.34 * s, tint(leaf, r.range(0.88, 1.12)), { seg: s > 1.7 ? 11 : 7, bump: 0.13, seed: r.range(0, 9) });
}
