import * as THREE from 'three';
import type { ThemeId } from '@/types';
import { buildMovers, buildProps, type MoverId, type PropId } from '../gen/flora';
import type { MeshArrays } from '../gen/mesh';
import type { Route, WorldData } from '../gen/world';
import { type CityUniforms, cityDepthMaterial, cityMaterial, makeUniforms, waterMaterial } from './materials';
import { Rng } from '@/lib/random';

export function toGeometry(a: MeshArrays) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(a.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(a.normal, 3));
  g.setAttribute('aCol', new THREE.BufferAttribute(a.aCol, 4, true));
  g.setAttribute('aFx', new THREE.BufferAttribute(a.aFx, 4, true));
  g.setAttribute('aGrow', new THREE.BufferAttribute(a.aGrow, 2));
  g.setIndex(new THREE.BufferAttribute(a.index, 1));
  return g;
}

class Track {
  private cum: Float32Array;
  length = 0;
  constructor(private r: Route) {
    const n = r.pts.length / 3, m = r.closed ? n + 1 : n;
    this.cum = new Float32Array(m);
    for (let i = 1; i < m; i++) { const a = (i - 1) * 3, b = (i % n) * 3; this.length += Math.hypot(r.pts[b] - r.pts[a], r.pts[b + 1] - r.pts[a + 1], r.pts[b + 2] - r.pts[a + 2]); this.cum[i] = this.length; }
  }
  at(s: number, out: THREE.Vector3) {
    s = ((s % this.length) + this.length) % this.length;
    let lo = 0, hi = this.cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.cum[m] <= s) lo = m; else hi = m; }
    const n = this.r.pts.length / 3, a = (lo % n) * 3, b = (hi % n) * 3, t = (s - this.cum[lo]) / (this.cum[hi] - this.cum[lo] || 1), p = this.r.pts;
    return out.set(p[a] + (p[b] - p[a]) * t, p[a + 1] + (p[b + 1] - p[a + 1]) * t, p[a + 2] + (p[b + 2] - p[a + 2]) * t);
  }
}
interface Mover { mesh: THREE.InstancedMesh; items: { track: Track; s: number; speed: number; off: number; scale: number; bob: number }[]; look: number }

export interface CityOptions { shadows: boolean; detail: number; traffic: number }

/** Everything three.js holds for one generated city. Built once per dataset and theme, then only uniforms change. */
export class City {
  group = new THREE.Group();
  u: CityUniforms = makeUniforms();
  private disposables: { dispose(): void }[] = [];
  private movers: Mover[] = [];
  private pools: THREE.InstancedMesh | null = null;
  triangles = 0;

  constructor(public data: WorldData, public theme: ThemeId, o: CityOptions) {
    const mat = cityMaterial(this.u), depth = cityDepthMaterial(this.u), water = waterMaterial(this.u);
    this.disposables.push(mat, depth, water);
    const add = (a: MeshArrays, cast = true) => { const g = toGeometry(a); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.customDepthMaterial = depth; m.castShadow = cast && o.shadows; m.receiveShadow = o.shadows; m.frustumCulled = false; this.disposables.push(g); this.group.add(m); this.triangles += a.index.length / 3; return m; };
    add(data.statics);
    for (const w of data.minis) { const m = add(w.mesh, false); m.position.set(w.x, w.y, w.z); m.scale.setScalar(w.scale); m.receiveShadow = false; }
    this.bridgesOfLight(o);

    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.BufferAttribute(data.water.position, 3)); wg.setAttribute('uv', new THREE.BufferAttribute(data.water.uv, 2)); wg.setAttribute('aKind', new THREE.BufferAttribute(data.water.kind, 1)); wg.setIndex(new THREE.BufferAttribute(data.water.index, 1)); wg.computeVertexNormals();
    const wm = new THREE.Mesh(wg, water); wm.receiveShadow = o.shadows; wm.renderOrder = 2; this.group.add(wm); this.disposables.push(wg);

    const props = buildProps(this.theme, o.detail), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
    for (const id of Object.keys(data.props) as PropId[]) {
      const d = data.props[id]!, n = d.length / 5, g = toGeometry(props[id]), im = new THREE.InstancedMesh(g, mat, n);
      for (let i = 0; i < n; i++) { const s = d[i * 5 + 4]; im.setMatrixAt(i, M.compose(P.set(d[i * 5], d[i * 5 + 1], d[i * 5 + 2]), Q.setFromAxisAngle(UP, d[i * 5 + 3]), S.set(s, s * (0.94 + ((i * 7) % 5) * 0.03), s))); }
      const small = id === 'grass' || id === 'flowers';
      im.customDepthMaterial = depth; im.castShadow = o.shadows && !small; im.receiveShadow = o.shadows; im.frustumCulled = false;
      this.group.add(im); this.disposables.push(g, im); this.triangles += (props[id].index.length / 3) * n;
    }
    if (data.props.lamp) this.lampPools(data.props.lamp);
    this.traffic(o, mat);
  }

  /** Soft discs of light under each lamp: the look of hundreds of lights for the price of none. */
  private lampPools(d: Float32Array) {
    const n = d.length / 5, g = new THREE.PlaneGeometry(1, 1), u = this.u;
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNight: u.uNight, uWarm: u.uWarm, uMorph: u.uMorph }, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      vertexShader: 'varying vec2 q; void main(){ q = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 q; uniform float uNight, uMorph; uniform vec3 uWarm; void main(){ float a = pow(max(0.0, 1.0 - length(q)), 1.8); gl_FragColor = vec4(uWarm * a * uNight * uMorph * 0.75, 1.0); }',
    });
    const im = new THREE.InstancedMesh(g, m, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
    for (let i = 0; i < n; i++) im.setMatrixAt(i, M.compose(new THREE.Vector3(d[i * 5], d[i * 5 + 1] + 0.12, d[i * 5 + 2]), Q, new THREE.Vector3(6, 6, 6)));
    im.frustumCulled = false; im.renderOrder = 1; this.pools = im; this.group.add(im); this.disposables.push(g, m, im);
  }

  private bridgesOfLight(o: CityOptions) {
    void o;
    for (const w of this.data.minis) {
      const a = new THREE.Vector3(w.x, w.y + 1, w.z), dir = a.clone().setY(0).normalize(), k = 1 / Math.max(Math.abs(dir.x) / 57, Math.abs(dir.z) / 68), b = dir.multiplyScalar(k * 0.98).setY(1);
      const mid = a.clone().add(b).multiplyScalar(0.5).add(new THREE.Vector3(0, 16, 0));
      const g = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(b, mid, a), 40, 0.28, 6);
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: this.u.uTime, m: this.u.uMorph, c: { value: new THREE.Color(this.theme === 'terra' ? 0x8ff5d0 : 0xffa8cf) } }, vertexShader: 'varying float s; void main(){ s = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying float s; uniform float t, m; uniform vec3 c; void main(){ float p = 0.45 + 0.55 * pow(0.5 + 0.5 * sin(s * 40.0 - t * 3.0), 6.0); gl_FragColor = vec4(c * p * m, 1.0); }' });
      this.group.add(new THREE.Mesh(g, m)); this.disposables.push(g, m);
    }
  }

  private traffic(o: CityOptions, mat: THREE.Material) {
    const geo = buildMovers(this.theme), r = new Rng(`traffic:${this.data.landmarks.length}`), R = this.data.routes, k = o.traffic;
    const palettes = this.theme === 'terra' ? [0xfdf6e4, 0xf0a93a, 0x5fae9a, 0xe8743c, 0xa9cf6a, 0x7fc4e0] : [0xfff4ee, 0xf28a4a, 0xf7a8bf, 0x8fbfe8, 0xd8483f, 0xf3d37a];
    const make = (id: MoverId, items: Mover['items'], look: number) => {
      if (!items.length) return;
      const g = toGeometry(geo[id]);
      if (id === 'car' || id === 'walker') { // paint each vehicle with its own instance colour, through the vertex palette
        const colors = items.map(() => r.pick(palettes));
        const groups = new Map<number, Mover['items']>(); items.forEach((it, i) => groups.set(colors[i], [...(groups.get(colors[i]) ?? []), it]));
        for (const [c, list] of groups) { const arr = { ...geo[id], aCol: geo[id].aCol.slice() }; for (let i = 0; i < arr.aCol.length; i += 4) if (arr.aCol[i] > 250 && arr.aCol[i + 1] > 250 && arr.aCol[i + 2] > 250) { arr.aCol[i] = c >> 16; arr.aCol[i + 1] = (c >> 8) & 255; arr.aCol[i + 2] = c & 255; } this.mover(toGeometry(arr), mat, list, look); }
        g.dispose(); return;
      }
      this.mover(g, mat, items, look);
    };
    const cars = R.cars.flatMap((rt) => { const t = new Track(rt), n = Math.round((t.length / 26) * k); return Array.from({ length: n }, (_, i) => ({ track: t, s: ((i + r.range(-0.25, 0.25)) / n) * t.length, speed: 5.2, off: 0, scale: 1.12, bob: 0 })); });
    make('car', cars, 0.6);
    if (R.rail) { const t = new Track(R.rail), items: Mover['items'] = []; for (const start of [0, t.length / 2]) for (let c = 0; c < 4; c++) items.push({ track: t, s: start - c * 3.45, speed: 11, off: 0, scale: 1, bob: 0 }); make('train', items, 1.2); }
    const rv = new Track(R.river); make('boat', Array.from({ length: Math.max(2, Math.round(6 * k)) }, (_, i) => ({ track: rv, s: (i / 6) * rv.length + r.range(-6, 6), speed: 1.5, off: r.range(-0.4, 0.4), scale: 1.25, bob: 0.05 })), 1);
    const walk = R.walks.flatMap((w) => { const t = new Track(w), n = Math.round((t.length / 15) * k); return Array.from({ length: n }, () => ({ track: t, s: r.range(0, t.length), speed: r.range(0.7, 1.1) * (r.chance(0.5) ? 1 : 1), off: r.range(-0.35, 0.35), scale: r.range(1.25, 1.55), bob: 0.03 })); }); make('walker', walk, 0.3);
    const lv = this.data.landmarks.reduce((m, l) => Math.max(m, l.level), 0);
    if (lv >= 7) make('flyer', R.air.slice(0, lv >= 9 ? 3 : 1).flatMap((a, i) => { const t = new Track(a); return Array.from({ length: 3 }, (_, q) => ({ track: t, s: (q / 3) * t.length, speed: 3.2 + i, off: 0, scale: 1.3, bob: 0.6 })); }), 3);
  }
  private mover(g: THREE.BufferGeometry, mat: THREE.Material, items: Mover['items'], look: number) {
    const im = new THREE.InstancedMesh(g, mat, items.length); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.customDepthMaterial = (this.group.children[0] as THREE.Mesh).customDepthMaterial;
    this.group.add(im); this.disposables.push(g, im); this.movers.push({ mesh: im, items, look });
  }

  private a = new THREE.Vector3(); private b = new THREE.Vector3(); private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private s = new THREE.Vector3(); private f = new THREE.Vector3(0, 0, 1);
  update(dt: number, t: number, moving: boolean) {
    this.u.uTime.value = t; this.u.uPulse.value = 0.5 + 0.5 * Math.sin(t * 4);
    if (this.pools) this.pools.visible = this.u.uNight.value > 0.02;
    // During playback traffic waits for the roads to be earned.
    const day = this.u.uDay.value, ld = this.data.levelDays;
    for (const mv of this.movers) {
      mv.items.forEach((it, i) => {
        if (moving) it.s += it.speed * dt;
        it.track.at(it.s, this.a); it.track.at(it.s + mv.look, this.b);
        this.b.sub(this.a); const L = this.b.length() || 1; this.b.divideScalar(L);
        if (it.off) { this.a.x += -this.b.z * it.off; this.a.z += this.b.x * it.off; }
        if (it.bob) this.a.y += Math.sin(t * (it.bob > 0.2 ? 0.7 : 7) + i * 1.7) * it.bob;
        this.q.setFromUnitVectors(this.f, this.b); if (Math.abs(this.b.y) < 0.4) this.q.setFromAxisAngle(this.s.set(0, 1, 0), Math.atan2(this.b.x, this.b.z));
        const need = mv.look === 1.2 ? ld[3] : mv.look === 0.6 ? ld[2] : mv.look === 3 ? ld[6] : -1, on = day >= (need ?? -1) ? 1 : 0.0001;
        mv.mesh.setMatrixAt(i, this.m.compose(this.a, this.q, this.s.setScalar(it.scale * on)));
      });
      mv.mesh.instanceMatrix.needsUpdate = true;
    }
  }
  dispose() { this.group.removeFromParent(); for (const d of this.disposables) d.dispose(); this.disposables = []; this.movers = []; }
}
