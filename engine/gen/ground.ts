import { Rng } from '@/lib/random';
import type { ThemeId } from '@/types';
import { BED_Y, CIVIC, COLS, DISTRICT, heightAt, PITCH, place, RAIL, RIVER, ROAD_V, ROADS_U, ROWS, SLAB_Y, U, V, type Warp, WATER_Y } from './layout';
import { KIND, lerp, type Mat, type MeshBuilder, mix, shade, smooth, tint, type V3 } from './mesh';
import { SAKURA as S, TERRA as T } from './palettes';

const CURB = 0.8;
export const bridgesFor = (level: number) => (level >= 3 ? [0, 1, 2, 3] : level === 2 ? [1, 2] : [1]);

/** Arched deck height over the river, ordinary ground elsewhere. */
export function deckHeight(u: number, v: number, w: Warp) {
  const g = heightAt(u, v, w);
  if (u <= RIVER.bankA || u >= RIVER.bankB) return g;
  const t = (u - RIVER.bankA) / (RIVER.bankB - RIVER.bankA);
  return g + 1.05 * Math.pow(Math.sin(Math.PI * t), 1.3);
}

type Zone = 'grass' | 'road' | 'walk' | 'quay' | 'path' | 'plaza';
export function zoneAt(u: number, v: number, level: number): Zone {
  if (u > RIVER.bankA && u < RIVER.bankB) return 'quay';
  for (const r of ROADS_U) if (v > r.from && v < r.to) return v < r.from + CURB || v > r.to - CURB ? 'walk' : 'road';
  if (u > ROAD_V[0] && u < ROAD_V[1]) return u < ROAD_V[0] + CURB || u > ROAD_V[1] - CURB ? 'walk' : 'road';
  if (v > CIVIC.from && v < CIVIC.to) {
    if (level >= 4 && u > 41 && u < 63) return 'plaza';
    return Math.abs(v - 69) < 1.1 || (level >= 4 && (u < 24 || u > 84)) ? 'path' : 'grass';
  }
  for (const v0 of ROWS) for (const k of [1, 2]) { const p = v0 + k * 2 * PITCH.v + (k - 1) * PITCH.path; if (v > p && v < p + PITCH.path && COLS.some((c) => u > c && u < c + DISTRICT.w)) return 'path'; }
  return 'grass';
}

function lines(max: number, fixed: number[], step: number) {
  const f = [...new Set([0, max, ...fixed].map((x) => Math.round(x * 100) / 100))].sort((a, b) => a - b), out: number[] = [];
  for (let i = 0; i < f.length - 1; i++) { const n = Math.max(1, Math.round((f[i + 1] - f[i]) / step)); for (let k = 0; k < n; k++) out.push(lerp(f[i], f[i + 1], k / n)); }
  out.push(max);
  return out;
}

export function buildGround(b: MeshBuilder, warp: Warp, theme: ThemeId, level: number, seed: string, detail: number) {
  const t = theme === 'terra', step = detail > 1 ? 1.15 : 1.9;
  b.at(0, 0, 0).owner(-1, 0);
  const uf = [ROAD_V[0], ROAD_V[0] + CURB, ROAD_V[1] - CURB, ROAD_V[1], RIVER.bankA, RIVER.a, RIVER.b, RIVER.bankB, 24, 41, 63, 84, ...COLS, ...COLS.map((c) => c + DISTRICT.w)];
  const vf = [CIVIC.from, CIVIC.to, 67.9, 70.1, ...ROWS.flatMap((r) => [r, r + 2 * PITCH.v, r + 2 * PITCH.v + PITCH.path, r + 4 * PITCH.v + PITCH.path, r + 4 * PITCH.v + 2 * PITCH.path, r + DISTRICT.d]), ...ROADS_U.flatMap((r) => [r.from, r.from + CURB, r.to - CURB, r.to])];
  const us = lines(U, uf, step), vs = lines(V, vf, step);
  const H = (u: number, v: number) => heightAt(u, v, warp);
  const P = (u: number, v: number, y = H(u, v)): V3 => { const [x, z] = place(u, v, warp); return [x, y, z]; };

  const grassA = t ? 0x7fc244 : 0x9fc665, grassB = t ? 0x5fa83a : 0x84b257, grassC = t ? 0xb8d458 : 0xc9d487;
  const road: Mat = level <= 2 ? { c: t ? 0xc99f66 : 0xd9c2a0, r: 1, k: KIND.earth } : t ? { c: level >= 6 ? 0xc9c2ae : 0x7d8480, r: 0.9, k: KIND.asphalt } : { c: 0x6b6475, r: 0.9, k: KIND.asphalt };
  const walk: Mat = level <= 2 ? { c: t ? 0xb7a06c : 0xcfc0a6, r: 1, k: KIND.earth } : { c: t ? 0xe9dfc6 : 0xe2dad8, r: 0.9, k: KIND.paving };
  const quay: Mat = { c: t ? 0xd8c79e : 0xcfc8cc, r: 0.9, k: KIND.paving };
  const path: Mat = { c: t ? 0xdcc794 : 0xe6dccd, r: 1, k: level >= 3 ? KIND.paving : KIND.earth };
  const plaza: Mat = { c: t ? 0xf1e4c4 : 0xf2e6e1, r: 0.85, k: KIND.paving };

  // Ground: every plan cell becomes one quad, so zone borders follow the bent streets exactly.
  for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < vs.length - 1; j++) {
    const u0 = us[i], u1 = us[i + 1], v0 = vs[j], v1 = vs[j + 1], cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    if (cu > RIVER.a && cu < RIVER.b) continue;
    const z = zoneAt(cu, cv, level);
    let m: Mat;
    if (z === 'grass') {
      const n = 0.5 + 0.5 * Math.sin(cu * 0.31 + warp.h) * Math.cos(cv * 0.27 + warp.p), n2 = 0.5 + 0.5 * Math.sin(cu * 0.9 - cv * 0.7 + warp.q);
      m = { c: mix(mix(grassA, grassB, n), grassC, n2 * 0.28), r: 1, k: KIND.grass };
    } else m = z === 'road' ? road : z === 'walk' ? walk : z === 'quay' ? quay : z === 'plaza' ? plaza : path;
    const q = [P(u0, v1), P(u1, v1), P(u1, v0), P(u0, v0)];
    b.quad(q[0], q[1], q[2], q[3], m);
  }

  // River walls, bed and quay copings
  const bank: Mat = t ? { c: 0xa9977a, r: 1 } : { c: 0x9b96a0, r: 0.95 };
  for (const [ru, sgn] of [[RIVER.a, 1], [RIVER.b, -1]] as const) for (let j = 0; j < vs.length - 1; j++) {
    const v0 = vs[j], v1 = vs[j + 1], rows = 4;
    for (let k = 0; k < rows; k++) {
      const f = (v: number, a: number): V3 => { const top = H(ru, v); const p = P(ru + sgn * a * 0.35, v); return [p[0], lerp(top, BED_Y, a), p[2]]; };
      const a0 = k / rows, a1 = (k + 1) / rows, m = tint(bank, 0.84 + 0.22 * (((j * 7 + k * 13) % 5) / 4));
      if (sgn > 0) b.quad(f(v1, a1), f(v0, a1), f(v0, a0), f(v1, a0), m); else b.quad(f(v0, a1), f(v1, a1), f(v1, a0), f(v0, a0), m);
    }
    const c0 = P(ru - sgn * 0.12, v0), c1 = P(ru - sgn * 0.12, v1);
    b.beam([c0[0], c0[1] + 0.06, c0[2]], [c1[0], c1[1] + 0.06, c1[2]], 0.26, tint(bank, 1.15));
  }
  for (let j = 0; j < vs.length - 1; j++) for (let k = 0; k < 4; k++) { const u0 = lerp(RIVER.a, RIVER.b, k / 4), u1 = lerp(RIVER.a, RIVER.b, (k + 1) / 4); b.quad(P(u0, vs[j + 1], BED_Y), P(u1, vs[j + 1], BED_Y), P(u1, vs[j], BED_Y), P(u0, vs[j], BED_Y), { c: k === 0 || k === 3 ? (t ? 0xb9a878 : 0xa8b4b0) : t ? 0x8d9c70 : 0x7f9aa5, r: 1 }); }

  // The cut edge of the model: rim, turf, then coursed earth
  const r = new Rng(`edge:${seed}`);
  const rim = t ? 0xd9ceb4 : 0xc4bec4, turf = t ? 0x6cb43a : 0x8cc152, soil = t ? [0xb9683a, 0xa65a33, 0x8d4a2c] : [0xc7694a, 0xb25843, 0x96493c];
  const side = (n: number, f: (k: number) => [number, number]) => {
    for (let k = 0; k < n; k++) {
      const [u0, v0] = f(k / n), [u1, v1] = f((k + 1) / n), a = P(u0, v0), c = P(u1, v1), mu = (u0 + u1) / 2, river = mu > RIVER.a && mu < RIVER.b;
      const layer = (y0: number, y1: number, abs: boolean, m: Mat) => { const Y = (p: V3, y: number) => (abs ? y : p[1] - y); b.quad([a[0], Y(a, y1), a[2]], [c[0], Y(c, y1), c[2]], [c[0], Y(c, y0), c[2]], [a[0], Y(a, y0), a[2]], m); };
      if (!river) { layer(0, 0.5, false, { c: shade(rim, r.range(0.92, 1.04)), r: 0.9 }); layer(0.5, 1.7, false, { c: shade(turf, r.range(0.94, 1.05)), r: 1 }); }
      const top0 = river ? BED_Y : a[1] - 1.7, top1 = river ? BED_Y : c[1] - 1.7, rows = 3;
      for (let q = 0; q < rows; q++) {
        const y = (tp: number, i: number) => lerp(tp, SLAB_Y, i / rows);
        b.quad([a[0], y(top0, q + 1), a[2]], [c[0], y(top1, q + 1), c[2]], [c[0], y(top1, q), c[2]], [a[0], y(top0, q), a[2]], { c: shade(soil[q], ((k + q) % 3 ? 1 : 0.93) * r.range(0.96, 1.04)), r: 1 });
      }
    }
  };
  const breaksU = [0, RIVER.a, RIVER.b, U], n = (len: number) => Math.max(1, Math.round(len / 3));
  for (let i = 0; i < 3; i++) { const a = breaksU[i], c = breaksU[i + 1]; side(n(c - a), (k) => [lerp(a, c, k), V]); side(n(c - a), (k) => [lerp(c, a, k), 0]); }
  side(n(V), (k) => [U, lerp(V, 0, k)]); side(n(V), (k) => [0, lerp(0, V, k)]);

  // Underside. From level 9 the city floats on its own root of rock.
  if (level >= 9) {
    const nn = 18, R = (i: number, j: number): V3 => {
      const x = (i / nn) * 2 - 1, z = (j / nn) * 2 - 1, d = Math.min(1, Math.max(Math.abs(x), Math.abs(z))), k = Math.pow(1 - Math.pow(d, 1.6), 0.8);
      const jag = 0.62 + 0.38 * Math.abs(Math.sin(i * 1.93 + warp.p) * Math.cos(j * 2.31 + warp.q)) + 0.22 * Math.sin(i * 0.9 + j * 1.3);
      return [(x * U) / 2, SLAB_Y - 46 * k * jag, (z * V) / 2];
    };
    for (let i = 0; i < nn; i++) for (let j = 0; j < nn; j++) { const dep = (SLAB_Y - R(i, j)[1]) / 46; b.quad(R(i, j), R(i + 1, j), R(i + 1, j + 1), R(i, j + 1), { c: shade(mix(t ? 0x9a5b3a : 0x9b6470, t ? 0x5d5a5e : 0x5b5378, Math.min(1, dep * 1.4)), r.range(0.85, 1.12)), r: 1 }); }
    for (let i = 0; i < 26; i++) { const p = R(r.int(3, nn - 3), r.int(3, nn - 3)), h = r.range(2, 6); b.lathe(p[0], p[1] - h * 0.7, p[2], [[0, 0], [h * 0.16, h * 0.35], [h * 0.12, h]], 5, t ? { ...T.glow } : { ...S.glow }); }
  } else b.quad([-U / 2, SLAB_Y, -V / 2], [U / 2, SLAB_Y, -V / 2], [U / 2, SLAB_Y, V / 2], [-U / 2, SLAB_Y, V / 2], { c: soil[2], r: 1 });

  // Curbs and lane markings
  if (level >= 3) {
    const line: Mat = { c: t ? 0xfaf6e6 : 0xffffff, r: 0.8 }, curb: Mat = { c: t ? 0xf4ecd8 : 0xf0eaec, r: 0.85 };
    const strip = (pts: [number, number][], w: number, y: number, m: Mat, dir: 'u' | 'v') => {
      for (let i = 0; i < pts.length - 1; i++) { const [a, c] = [pts[i], pts[i + 1]], o = w / 2, y0 = deckHeight(a[0], a[1], warp) + y, y1 = deckHeight(c[0], c[1], warp) + y; dir === 'u' ? b.quad(P(a[0], a[1] + o, y0), P(c[0], c[1] + o, y1), P(c[0], c[1] - o, y1), P(a[0], a[1] - o, y0), m) : b.quad(P(a[0] - o, a[1], y0), P(c[0] - o, c[1], y1), P(c[0] + o, c[1], y1), P(a[0] + o, a[1], y0), m); }
    };
    const crossV = (v: number) => ROADS_U.some((q) => v > q.from - 1 && v < q.to + 1), crossU = (u: number) => u > ROAD_V[0] - 1 && u < ROAD_V[1] + 1;
    for (const q of ROADS_U) {
      const c = (q.from + q.to) / 2;
      for (let u = 1; u < U - 1; u += 3) if (!crossU(u) && !crossU(u + 1.4)) strip([[u, c], [u + 0.7, c], [u + 1.4, c]], 0.13, 0.05, line, 'u');
      for (const e of [q.from + CURB, q.to - CURB]) for (let u = 0; u < U - 0.5; u += 1.2) if (!crossU(u + 0.6) && !(u + 1.2 > RIVER.bankA && u < RIVER.bankB)) { const A = P(u, e), C = P(Math.min(U, u + 1.2), e); b.beam([A[0], A[1] + 0.03, A[2]], [C[0], C[1] + 0.03, C[2]], 0.16, curb); }
      for (const uu of [ROAD_V[0] - 1.3, ROAD_V[1] + 1.3]) for (let k = 0; k < 6; k++) { const v = lerp(q.from + CURB + 0.2, q.to - CURB - 0.2, k / 5); strip([[uu - 0.55, v], [uu + 0.55, v]], 0.26, 0.055, line, 'u'); }
    }
    const c = (ROAD_V[0] + ROAD_V[1]) / 2;
    for (let v = 1; v < V - 1; v += 3) if (!crossV(v) && !crossV(v + 1.4)) strip([[c, v], [c, v + 0.7], [c, v + 1.4]], 0.13, 0.05, line, 'v');
    for (const e of [ROAD_V[0] + CURB, ROAD_V[1] - CURB]) for (let v = 0; v < V - 0.5; v += 1.2) if (!crossV(v + 0.6)) { const A = P(e, v), C = P(e, Math.min(V, v + 1.2)); b.beam([A[0], A[1] + 0.03, A[2]], [C[0], C[1] + 0.03, C[2]], 0.16, curb); }
    for (const q of ROADS_U) for (const vv of [q.from - 1.3, q.to + 1.3]) for (let k = 0; k < 6; k++) { const u = lerp(ROAD_V[0] + CURB + 0.2, ROAD_V[1] - CURB - 0.2, k / 5); strip([[u, vv - 0.55], [u, vv + 0.55]], 0.26, 0.055, line, 'v'); }
  }

  // Bridges
  for (const i of bridgesFor(level)) {
    const q = ROADS_U[i], n2 = 16, deck: Mat = level <= 2 ? (t ? T.plank : S.plank) : road, railM: Mat = t ? T.wood : S.red, ua = RIVER.bankA - 0.6, ub = RIVER.bankB + 0.6;
    const at = (k: number, v: number, dy: number): V3 => { const u = lerp(ua, ub, k / n2); return P(u, v, deckHeight(u, v, warp) + dy); };
    for (let k = 0; k < n2; k++) {
      const plank = level <= 2 ? tint(deck, k % 2 ? 0.92 : 1.06) : deck;
      b.quad(at(k, q.to, 0.06), at(k + 1, q.to, 0.06), at(k + 1, q.from, 0.06), at(k, q.from, 0.06), plank);
      b.quad(at(k, q.from, -0.32), at(k + 1, q.from, -0.32), at(k + 1, q.to, -0.32), at(k, q.to, -0.32), tint(railM, 0.6));
      b.quad(at(k, q.to, -0.32), at(k + 1, q.to, -0.32), at(k + 1, q.to, 0.1), at(k, q.to, 0.1), railM);
      b.quad(at(k + 1, q.from, -0.32), at(k, q.from, -0.32), at(k, q.from, 0.1), at(k + 1, q.from, 0.1), railM);
      for (const v of [q.from + 0.12, q.to - 0.12]) { b.beam(at(k, v, 0.72), at(k + 1, v, 0.72), 0.12, railM); if (!t) b.beam(at(k, v, 0.42), at(k + 1, v, 0.42), 0.07, railM); const p = at(k, v, 0); b.box(p[0], p[1], p[2], 0.13, k % 4 === 0 ? 1.0 : 0.74, 0.13, railM); if (k % 4 === 0) b.box(p[0], p[1] + 1.0, p[2], 0.2, 0.1, 0.2, t ? T.white : S.gold); else if (t) b.beam(p, at(k + 1, v, 0.7), 0.06, railM); }
    }
    for (const u of [RIVER.a + 2.6, RIVER.b - 2.6]) for (const v of [q.from + 0.7, q.to - 0.7]) { const p = P(u, v, BED_Y); b.box(p[0], p[1], p[2], 0.5, deckHeight(u, v, warp) - BED_Y - 0.2, 0.5, t ? T.stone : S.deepred); }
  }
}

/** Railing along both quays, broken where a bridge lands. */
export function buildQuayRail(b: MeshBuilder, warp: Warp, theme: ThemeId, level: number) {
  if (level < 2) return;
  b.at(0, 0, 0).owner(-1, 0);
  const t = theme === 'terra', m: Mat = t ? T.wood : S.deepred, open = bridgesFor(level).map((i) => ROADS_U[i]);
  for (const u of [RIVER.a - 0.35, RIVER.b + 0.35]) for (let v = 0.5; v < V - 1.6; v += 1.6) {
    if (open.some((q) => v + 1.6 > q.from - 0.2 && v < q.to + 0.2)) continue;
    const A = place(u, v, warp), B = place(u, v + 1.6, warp), y = heightAt(u, v, warp);
    b.box(A[0], y, A[1], 0.11, 0.62, 0.11, m, { top: 0.8 }); b.beam([A[0], y + 0.55, A[1]], [B[0], y + 0.55, B[1]], 0.07, m); b.beam([A[0], y + 0.3, A[1]], [B[0], y + 0.3, B[1]], 0.045, m);
  }
}

export function railPath(warp: Warp, n = 260): V3[] {
  const i = RAIL.inset, R = 8, w = U - 2 * i, h = V - 2 * i, pts: V3[] = [];
  const seg = [w - 2 * R, (Math.PI / 2) * R, h - 2 * R, (Math.PI / 2) * R], total = 2 * (seg[0] + seg[1] + seg[2] + seg[3]);
  for (let k = 0; k < n; k++) {
    let s = (k / n) * total, u: number, v: number;
    const half = s >= total / 2; if (half) s -= total / 2;
    if (s < seg[0]) { u = i + R + s; v = i; }
    else if ((s -= seg[0]) < seg[1]) { const a = s / R; u = i + w - R + Math.sin(a) * R; v = i + R - Math.cos(a) * R; }
    else if ((s -= seg[1]) < seg[2]) { u = i + w; v = i + R + s; }
    else { s -= seg[2]; const a = s / R; u = i + w - R + Math.cos(a) * R; v = i + h - R + Math.sin(a) * R; }
    if (half) { u = U - u; v = V - v; }
    const [x, z] = place(u, v, warp);
    pts.push([x, 0.55 * heightAt(u, v, warp) + RAIL.y + 1.2, z]);
  }
  // soften the vertical profile
  for (let q = 0; q < 6; q++) { const y = pts.map((p) => p[1]); pts.forEach((p, k) => (p[1] = (y[(k + n - 1) % n] + 2 * y[k] + y[(k + 1) % n]) / 4)); }
  return pts;
}

export function buildRail(b: MeshBuilder, warp: Warp, theme: ThemeId, level: number, day: number) {
  if (level < 4) return;
  const t = theme === 'terra', pts = railPath(warp), n = pts.length, beam: Mat = t ? T.white : S.concrete, metal: Mat = t ? T.metal : S.dark;
  b.at(0, 0, 0).owner(day, 0);
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n], dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
    b.beam([p[0], p[1] - 0.24, p[2]], [q[0], q[1] - 0.24, q[2]], 0.46, beam);
    for (const s of [-0.5, 0.5]) b.beam([p[0] + nx * s, p[1] - 0.02, p[2] + nz * s], [q[0] + nx * s, q[1] - 0.02, q[2] + nz * s], 0.1, metal);
    b.beam([p[0] + nx * 0.72, p[1] - 0.06, p[2] + nz * 0.72], [p[0] - nx * 0.72, p[1] - 0.06, p[2] - nz * 0.72], 0.14, t ? T.wood : S.timber);
    if (i % 5 === 0) { const g = Math.abs(p[0] - (RIVER.mid - U / 2)) < 5 ? BED_Y : -1.5; b.box(p[0], g, p[2], 0.6, p[1] - g - 0.4, 0.6, beam, { top: 0.7 }); b.box(p[0], p[1] - 0.72, p[2], 1.1, 0.24, 1.1, beam); }
  }
}
export { smooth, WATER_Y };
