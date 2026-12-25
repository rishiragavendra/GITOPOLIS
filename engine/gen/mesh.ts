/**
 * A small geometry kit with no three.js dependency, so it can run in a worker.
 * Everything static in a city ends up in one buffer and one draw call.
 *
 * Per-vertex data:
 *   aCol  rgb (sRGB) + night glow
 *   aFx   roughness, metalness, kind, sway
 *   aGrow day index that raises the vertex (-1 = always there), ground height
 */
export const KIND = { plain: 0, leafA: 1, leafB: 2, glow: 3, grass: 4, paving: 5, asphalt: 6, earth: 7 } as const;

export interface Mat { c: number; r?: number; m?: number; e?: number; k?: number; s?: number }
export interface MeshArrays { position: Float32Array; normal: Float32Array; aCol: Uint8Array; aFx: Uint8Array; aGrow: Float32Array; index: Uint32Array }
export type V3 = [number, number, number];

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export function shade(hex: number, f: number) {
  const g = (s: number) => clamp(((hex >> s) & 255) * f, 0, 255) | 0;
  return (g(16) << 16) | (g(8) << 8) | g(0);
}
export function mix(a: number, b: number, t: number) {
  const g = (s: number) => lerp((a >> s) & 255, (b >> s) & 255, t) | 0;
  return (g(16) << 16) | (g(8) << 8) | g(0);
}
export const tint = (m: Mat, f: number): Mat => ({ ...m, c: shade(m.c, f) });

export class MeshBuilder {
  private pos = new Float32Array(3 * 4096);
  private nor = new Float32Array(3 * 4096);
  private col = new Uint8Array(4 * 4096);
  private fx = new Uint8Array(4 * 4096);
  private grow = new Float32Array(2 * 4096);
  private idx = new Uint32Array(3 * 8192);
  n = 0;
  i = 0;
  private day = -1;
  private base = 0;
  private tx = 0; private ty = 0; private tz = 0; private cs = 1; private sn = 0; private sc = 1;

  at(x: number, y: number, z: number, rot = 0, scale = 1) { this.tx = x; this.ty = y; this.tz = z; this.cs = Math.cos(rot); this.sn = Math.sin(rot); this.sc = scale; return this; }
  owner(day: number, base: number) { this.day = day; this.base = base; return this; }

  private room(v: number, t: number): void {
    if ((this.n + v) * 3 > this.pos.length) {
      const g = <T extends Float32Array | Uint8Array>(a: T, C: { new (n: number): T }) => { const b = new C(a.length * 2); b.set(a); return b; };
      this.pos = g(this.pos, Float32Array); this.nor = g(this.nor, Float32Array); this.col = g(this.col, Uint8Array); this.fx = g(this.fx, Uint8Array); this.grow = g(this.grow, Float32Array);
      this.room(v, t); return;
    }
    if (this.i + t * 3 > this.idx.length) { const b = new Uint32Array(this.idx.length * 2); b.set(this.idx); this.idx = b; this.room(v, t); }
  }

  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, m: Mat, c = m.c) {
    const i = this.n++;
    const X = x * this.sc, Y = y * this.sc, Z = z * this.sc;
    this.pos[i * 3] = this.tx + X * this.cs + Z * this.sn;
    this.pos[i * 3 + 1] = this.ty + Y;
    this.pos[i * 3 + 2] = this.tz - X * this.sn + Z * this.cs;
    this.nor[i * 3] = nx * this.cs + nz * this.sn;
    this.nor[i * 3 + 1] = ny;
    this.nor[i * 3 + 2] = -nx * this.sn + nz * this.cs;
    this.col[i * 4] = (c >> 16) & 255; this.col[i * 4 + 1] = (c >> 8) & 255; this.col[i * 4 + 2] = c & 255; this.col[i * 4 + 3] = (m.e ?? 0) * 255;
    this.fx[i * 4] = (m.r ?? 0.8) * 255; this.fx[i * 4 + 1] = (m.m ?? 0) * 255; this.fx[i * 4 + 2] = m.k ?? 0; this.fx[i * 4 + 3] = (m.s ?? 0) * 255;
    this.grow[i * 2] = this.day; this.grow[i * 2 + 1] = this.base;
    return i;
  }
  tri(a: number, b: number, c: number) { this.idx[this.i++] = a; this.idx[this.i++] = b; this.idx[this.i++] = c; }

  /** Counter-clockwise seen from outside. */
  quad(a: V3, b: V3, c: V3, d: V3, m: Mat, cTop = m.c) {
    this.room(4, 2);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const i = this.vert(...a, nx, ny, nz, m); this.vert(...b, nx, ny, nz, m); this.vert(...c, nx, ny, nz, m, cTop); this.vert(...d, nx, ny, nz, m, cTop);
    this.tri(i, i + 1, i + 2); this.tri(i, i + 2, i + 3);
  }
  tri3(a: V3, b: V3, c: V3, m: Mat) { this.quad(a, b, c, c, m); this.i -= 3; }

  /** y is the bottom. `top` scales the upper face. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, m: Mat, o: { rot?: number; top?: number; bottom?: boolean } = {}) {
    const c = Math.cos(o.rot ?? 0), s = Math.sin(o.rot ?? 0), t = o.top ?? 1, hw = w / 2, hd = d / 2;
    const p = (a: number, b: number, yy: number, k: number): V3 => [x + a * k * c + b * k * s, yy, z - a * k * s + b * k * c];
    const A = p(-hw, hd, y, 1), B = p(hw, hd, y, 1), C = p(hw, -hd, y, 1), D = p(-hw, -hd, y, 1);
    const E = p(-hw, hd, y + h, t), F = p(hw, hd, y + h, t), G = p(hw, -hd, y + h, t), H = p(-hw, -hd, y + h, t);
    this.quad(A, B, F, E, m); this.quad(B, C, G, F, m); this.quad(C, D, H, G, m); this.quad(D, A, E, H, m); this.quad(E, F, G, H, m);
    if (o.bottom) this.quad(D, C, B, A, m);
  }

  /** Flat pane facing side 0 +z, 1 +x, 2 -z, 3 -x. `off` is the distance from the centre. */
  pane(side: number, off: number, along: number, y: number, w: number, h: number, m: Mat) {
    const f = (a: number, yy: number): V3 => side === 0 ? [a, yy, off] : side === 1 ? [off, yy, -a] : side === 2 ? [-a, yy, -off] : [-off, yy, a];
    this.quad(f(along - w / 2, y), f(along + w / 2, y), f(along + w / 2, y + h), f(along - w / 2, y + h), m);
  }
  /** Shallow box fixed to a side. */
  slab(side: number, off: number, along: number, y: number, w: number, h: number, t: number, m: Mat) {
    const o = off + t / 2;
    if (side === 0) this.box(along, y, o, w, h, t, m); else if (side === 1) this.box(o, y, -along, t, h, w, m);
    else if (side === 2) this.box(-along, y, -o, w, h, t, m); else this.box(-o, y, along, t, h, w, m);
  }

  /** Surface of revolution from [radius, height] pairs, bottom to top. */
  lathe(x: number, y: number, z: number, pts: [number, number][], seg: number, m: Mat, o: { colors?: number[]; flat?: boolean; ripple?: (a: number, k: number) => number; squash?: number } = {}) {
    const sq = o.squash ?? 1;
    for (let k = 0; k < pts.length - 1; k++) {
      const [r0, y0] = pts[k], [r1, y1] = pts[k + 1];
      const dl = Math.hypot(y1 - y0, r0 - r1) || 1, nr = (y1 - y0) / dl, ny = (r0 - r1) / dl;
      this.room((seg + 1) * 2, seg * 2);
      const base = this.n, c0 = o.colors?.[k] ?? m.c, c1 = o.colors?.[k + 1] ?? m.c;
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * Math.PI * 2, ca = Math.sin(a), sa = Math.cos(a), q0 = o.ripple?.(a, k) ?? 1, q1 = o.ripple?.(a, k + 1) ?? 1;
        this.vert(x + ca * r0 * q0, y + y0, z + sa * r0 * q0 * sq, ca * nr, ny, sa * nr, m, c0);
        this.vert(x + ca * r1 * q1, y + y1, z + sa * r1 * q1 * sq, ca * nr, ny, sa * nr, m, c1);
      }
      for (let j = 0; j < seg; j++) { const q = base + j * 2; this.tri(q, q + 2, q + 3); this.tri(q, q + 3, q + 1); }
    }
  }
  cyl(x: number, y: number, z: number, r0: number, r1: number, h: number, seg: number, m: Mat, cap: Mat | null = m) {
    this.lathe(x, y, z, cap ? [[r0, 0], [r1, h], [0, h]] : [[r0, 0], [r1, h]], seg, m, cap && cap !== m ? { colors: [m.c, m.c, m.c] } : {});
    if (cap && cap !== m) this.lathe(x, y + 0.01, z, [[r1, h], [0, h]], seg, cap);
  }

  /** Rounded blob with optional knobbly surface and a light-from-above gradient baked into the colour. */
  blob(x: number, y: number, z: number, rx: number, ry: number, rz: number, m: Mat, o: { seg?: number; bump?: number; seed?: number; low?: number; flatBottom?: number } = {}) {
    const seg = o.seg ?? 8, rows = Math.max(4, Math.round(seg * 0.75)), bump = o.bump ?? 0, sd = o.seed ?? 0, low = o.low ?? 0.72;
    this.room((seg + 1) * (rows + 1), seg * rows * 2);
    const base = this.n;
    for (let r = 0; r <= rows; r++) {
      const ph = (r / rows) * Math.PI, sp = Math.sin(ph), cp = -Math.cos(ph);
      for (let j = 0; j <= seg; j++) {
        const th = ((j % seg) / seg) * Math.PI * 2 + (r % 2 ? Math.PI / seg : 0);
        const nx = Math.sin(th) * sp, nz = Math.cos(th) * sp;
        const q = Math.sin(nx * 9 + sd) * Math.sin(cp * 8 + sd * 1.7) * Math.sin(nz * 9 - sd);
        const k = 1 + bump * q + (bump ? bump * 0.6 * (((r + j) % 2) - 0.5) * sp : 0);
        let yy = cp * k; if (o.flatBottom && yy < -o.flatBottom) yy = -o.flatBottom;
        const f = lerp(low, 1.08, (cp + 1) / 2) * (1 + bump * 1.1 * q);
        this.vert(x + nx * rx * k, y + yy * ry, z + nz * rz * k, nx, cp, nz, m, shade(m.c, f));
      }
    }
    for (let r = 0; r < rows; r++) for (let j = 0; j < seg; j++) { const a = base + r * (seg + 1) + j, b = a + seg + 1; this.tri(a, a + 1, b + 1); this.tri(a, b + 1, b); }
  }

  /** Square beam between two points. */
  beam(a: V3, b: V3, t: number, m: Mat) {
    const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1;
    const f: V3 = [d[0] / l, d[1] / l, d[2] / l], up: V3 = Math.abs(f[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
    let r: V3 = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]];
    const rl = Math.hypot(...r) || 1; r = [r[0] / rl, r[1] / rl, r[2] / rl];
    const u: V3 = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], h = t / 2;
    const p = (o: V3, x: number, y: number): V3 => [o[0] + r[0] * x * h + u[0] * y * h, o[1] + r[1] * x * h + u[1] * y * h, o[2] + r[2] * x * h + u[2] * y * h];
    const A = [p(a, -1, -1), p(a, 1, -1), p(a, 1, 1), p(a, -1, 1)], B = [p(b, -1, -1), p(b, 1, -1), p(b, 1, 1), p(b, -1, 1)];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(A[j], A[i], B[i], B[j], m); }
    this.quad(A[0], A[1], A[2], A[3], m); this.quad(B[3], B[2], B[1], B[0], m);
  }
  tube(pts: V3[], r: number, seg: number, m: Mat, closed = false) {
    const n = pts.length, rings = closed ? n + 1 : n;
    this.room(rings * (seg + 1), rings * seg * 2);
    const base = this.n;
    for (let i = 0; i < rings; i++) {
      const p = pts[i % n], a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, f: V3 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l];
      const up: V3 = Math.abs(f[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
      let s: V3 = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]]; const sl = Math.hypot(...s); s = [s[0] / sl, s[1] / sl, s[2] / sl];
      const u: V3 = [s[1] * f[2] - s[2] * f[1], s[2] * f[0] - s[0] * f[2], s[0] * f[1] - s[1] * f[0]];
      for (let j = 0; j <= seg; j++) { const t = (j / seg) * Math.PI * 2, c = Math.cos(t), q = Math.sin(t), nx = s[0] * c + u[0] * q, ny = s[1] * c + u[1] * q, nz = s[2] * c + u[2] * q; this.vert(p[0] + nx * r, p[1] + ny * r, p[2] + nz * r, nx, ny, nz, m); }
    }
    for (let i = 0; i < rings - 1; i++) for (let j = 0; j < seg; j++) { const a = base + i * (seg + 1) + j, b = a + seg + 1; this.tri(a, b + 1, a + 1); this.tri(a, b, b + 1); }
  }
  ring(x: number, y: number, z: number, R: number, r: number, seg: number, m: Mat, o: { tilt?: number; yaw?: number; from?: number; to?: number } = {}) {
    const t = o.tilt ?? 0, w = o.yaw ?? 0, f = o.from ?? 0, e = o.to ?? 1, closed = e - f >= 1, k = closed ? seg : seg + 1;
    const pts: V3[] = Array.from({ length: k }, (_, i) => {
      const a = lerp(f, e, i / seg) * Math.PI * 2, X = Math.cos(a) * R, Z = Math.sin(a) * R, Y = Z * Math.sin(t), Z2 = Z * Math.cos(t);
      return [x + X * Math.cos(w) + Z2 * Math.sin(w), y + Y, z - X * Math.sin(w) + Z2 * Math.cos(w)];
    });
    this.tube(pts, r, 6, m, closed);
  }

  /** Straight gable roof, ridge along x. */
  gable(x: number, y: number, z: number, w: number, d: number, h: number, over: number, roof: Mat, wall: Mat, t = 0.12) {
    const W = w / 2 + over, D = d / 2 + over, drop = (over * h) / (d / 2), y0 = y - drop;
    for (const s of [1, -1]) {
      const e: V3 = [x - W * s, y0, z + D * s], f: V3 = [x + W * s, y0, z + D * s], g: V3 = [x + W * s, y + h, z], k: V3 = [x - W * s, y + h, z];
      const up = (p: V3): V3 => [p[0], p[1] + t, p[2]];
      this.quad(up(e), up(f), up(g), up(k), roof, shade(roof.c, 1.1));
      this.quad(f, e, k, g, tint(roof, 0.6));
      this.quad(e, f, up(f), up(e), tint(roof, 0.8));
      this.quad(f, g, up(g), up(f), tint(roof, 0.75)); this.quad(k, e, up(e), up(k), tint(roof, 0.75));
      this.tri3([x + (w / 2) * s, y, z + (d / 2) * s], [x + (w / 2) * s, y, z - (d / 2) * s], [x + (w / 2) * s, y + h, z], wall);
    }
    this.box(x, y + h + t * 0.5, z, W * 2 + 0.04, t, t * 1.4, tint(roof, 0.75));
  }

  /**
   * Curved Japanese hip roof. Eaves sweep up at the corners, tile courses are
   * modelled as alternating ribs, and hips carry raised ridges.
   * `topW`/`topD` leave a flat top for the storey above (0 closes to a point or ridge).
   */
  sweep(x: number, y: number, z: number, w: number, d: number, h: number, over: number, tile: Mat, trim: Mat, o: { topW?: number; topD?: number; lift?: number; seg?: number; rows?: number; ribs?: boolean } = {}) {
    const seg = o.seg ?? 10, rows = o.rows ?? 4, lift = o.lift ?? 0.32;
    const W0 = w / 2 + over, D0 = d / 2 + over, W1 = (o.topW ?? Math.max(0, w - d)) / 2, D1 = (o.topD ?? 0) / 2;
    const at = (side: number, s: number, t: number): V3 => {
      // s runs -1..1 along the eave, t runs 0 (eave) .. 1 (top)
      const hw = lerp(W0, W1, t), hd = lerp(D0, D1, t);
      const yy = h * Math.pow(t, 1.55) + lift * Math.pow(Math.abs(s), 3.2) * (1 - t) * (1 - t);
      const flare = 1 + 0.03 * Math.pow(Math.abs(s), 4) * (1 - t);
      return side === 0 ? [x + s * hw * flare, y + yy, z + hd * flare] : side === 1 ? [x + hw * flare, y + yy, z - s * hd * flare] : side === 2 ? [x - s * hw * flare, y + yy, z - hd * flare] : [x - hw * flare, y + yy, z + s * hd * flare];
    };
    const thick = 0.09;
    for (let side = 0; side < 4; side++) {
      for (let j = 0; j < seg; j++) {
        const s0 = (j / seg) * 2 - 1, s1 = ((j + 1) / seg) * 2 - 1, rib = o.ribs === false ? 1 : j % 2 ? 0.86 : 1.06;
        for (let r = 0; r < rows; r++) {
          const t0 = r / rows, t1 = (r + 1) / rows;
          this.quad(at(side, s0, t0), at(side, s1, t0), at(side, s1, t1), at(side, s0, t1), tint(tile, rib * lerp(0.92, 1.08, t0)));
        }
        const a = at(side, s0, 0), b = at(side, s1, 0);
        this.quad([a[0], a[1] - thick, a[2]], [b[0], b[1] - thick, b[2]], b, a, trim);
        // soffit
        const ia: V3 = [lerp(a[0], x, 0.42), y - 0.02, lerp(a[2], z, 0.42)], ib: V3 = [lerp(b[0], x, 0.42), y - 0.02, lerp(b[2], z, 0.42)];
        this.quad([b[0], b[1] - thick, b[2]], [a[0], a[1] - thick, a[2]], ia, ib, tint(trim, 0.55));
      }
      const hip = Array.from({ length: rows + 1 }, (_, r) => { const p = at(side, 1, r / rows); return [p[0], p[1] + 0.05, p[2]] as V3; });
      for (let r = 0; r < rows; r++) this.beam(hip[r], hip[r + 1], 0.1, tint(tile, 0.7));
      this.box(hip[0][0], hip[0][1] - 0.02, hip[0][2], 0.14, 0.2, 0.14, trim, { top: 0.4 });
    }
    if (W1 > 0.01 && D1 <= 0.01) { this.box(x, y + h - 0.02, z, W1 * 2 + 0.24, 0.16, 0.16, tint(tile, 0.72)); for (const s of [-1, 1]) this.box(x + s * (W1 + 0.1), y + h, z, 0.12, 0.3, 0.18, trim, { top: 0.6 }); }
    if (D1 > 0.01) this.quad([x - W1, y + h, z + D1], [x + W1, y + h, z + D1], [x + W1, y + h, z - D1], [x - W1, y + h, z - D1], tint(tile, 0.8));
  }

  /** Curved gable roof (kirizuma), ridge along x. */
  curl(x: number, y: number, z: number, w: number, d: number, h: number, over: number, tile: Mat, trim: Mat, wall: Mat, seg = 8) {
    const W = w / 2 + over * 0.8, D = d / 2 + over, rows = 4;
    const P = (s: number, t: number, sx: number): V3 => [x + sx * W, y - 0.12 + (h + 0.12) * Math.pow(t, 1.5) + 0.1 * Math.pow(Math.abs(sx), 4) * (1 - t * 0.4), z + s * D * (1 - t)];
    for (const s of [1, -1]) {
      for (let j = 0; j < seg; j++) {
        const a = ((j / seg) * 2 - 1) * s, b = (((j + 1) / seg) * 2 - 1) * s, rib = j % 2 ? 0.86 : 1.05;
        for (let r = 0; r < rows; r++) this.quad(P(s, r / rows, a), P(s, r / rows, b), P(s, (r + 1) / rows, b), P(s, (r + 1) / rows, a), tint(tile, rib * lerp(0.92, 1.08, r / rows)));
        const A = P(s, 0, a), B = P(s, 0, b);
        this.quad([A[0], A[1] - 0.09, A[2]], [B[0], B[1] - 0.09, B[2]], B, A, trim);
        this.quad([B[0], B[1] - 0.09, B[2]], [A[0], A[1] - 0.09, A[2]], [A[0], y, z + s * d * 0.3], [B[0], y, z + s * d * 0.3], tint(trim, 0.55));
      }
      for (let r = 0; r < rows; r++) for (const e of [-1, 1]) this.beam(P(s, r / rows, e), P(s, (r + 1) / rows, e), 0.11, trim);
      this.tri3([x + (w / 2) * s, y, z + (d / 2) * s], [x + (w / 2) * s, y, z - (d / 2) * s], [x + (w / 2) * s, y + h * 0.92, z], wall);
    }
    this.box(x, y + h - 0.03, z, W * 2 + 0.1, 0.17, 0.18, tint(tile, 0.7));
    for (const s of [-1, 1]) this.box(x + s * W, y + h, z, 0.12, 0.3, 0.2, trim, { top: 0.5 });
  }

  /** Highest world y written since vertex `from`. */
  topSince(from: number) { let y = -Infinity; for (let i = from; i < this.n; i++) y = Math.max(y, this.pos[i * 3 + 1]); return y; }

  finish(): MeshArrays {
    return { position: this.pos.slice(0, this.n * 3), normal: this.nor.slice(0, this.n * 3), aCol: this.col.slice(0, this.n * 4), aFx: this.fx.slice(0, this.n * 4), aGrow: this.grow.slice(0, this.n * 2), index: this.idx.slice(0, this.i) };
  }
}
