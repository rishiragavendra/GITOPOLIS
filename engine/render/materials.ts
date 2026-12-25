import * as THREE from 'three';
import type { ThemeId } from '@/types';

/** One uniform set per city, shared by its buildings, trees, water and shadows. */
export function makeUniforms() {
  return {
    uTime: { value: 0 }, uDay: { value: 1e6 }, uMorph: { value: 1 }, uNight: { value: 0 }, uSnow: { value: 0 }, uWet: { value: 0 }, uWind: { value: 1 }, uSel: { value: -99 }, uPulse: { value: 0 },
    uLeafA0: { value: new THREE.Color() }, uLeafA1: { value: new THREE.Color() }, uLeafB0: { value: new THREE.Color() }, uLeafB1: { value: new THREE.Color() },
    uGrass: { value: new THREE.Color(1, 1, 1) }, uWarm: { value: new THREE.Color(1, 0.72, 0.36) }, uDeep: { value: new THREE.Color() }, uShallow: { value: new THREE.Color() }, uFoam: { value: new THREE.Color(1, 1, 1) },
  };
}
export type CityUniforms = ReturnType<typeof makeUniforms>;

const GROW_PARS = /* glsl */ `
attribute vec2 aGrow;
uniform float uDay, uMorph, uTime, uWind;
varying float vOwner;
float backOut(float t){ float c=1.35; float x=t-1.0; return 1.0+(c+1.0)*x*x*x+c*x*x; }
float morphAt(vec2 p){ return smoothstep(0.0,1.0,clamp(uMorph*1.9-length(p)/95.0,0.0,1.0)); }`;
const GROW = /* glsl */ `
vOwner = aGrow.x;
#ifdef USE_INSTANCING
  float gm = morphAt(instanceMatrix[3].xz);
  transformed *= max(gm, 0.0001);
#else
  float gm = aGrow.x < 0.0 ? 1.0 : clamp((uDay - aGrow.x) / 2.6, 0.0, 1.0);
  float keep = aGrow.x < 0.0 && aGrow.y == 0.0 ? 1.0 : 0.0; // terrain never folds away
  // Bases above 500 mark things that float free of the ground: they move as one piece.
  float afloat = step(500.0, aGrow.y); float base = aGrow.y - 1000.0 * afloat;
  gm *= mix(afloat > 0.5 ? morphAt(vec2(0.0, 60.0)) : morphAt(position.xz), 1.0, keep);
  float gs = gm >= 1.0 ? 1.0 : backOut(gm);
  transformed.y = base + (transformed.y - base) * gs - (1.0 - smoothstep(0.0, 0.14, gm)) * 1.7;
  if (afloat > 0.5 && gm < 0.004) transformed = vec3(position.x, -400.0, position.z);
#endif`;
const SWAY = /* glsl */ `
#ifdef USE_INSTANCING
  vec3 ip = instanceMatrix[3].xyz;
#else
  vec3 ip = position;
#endif
  float sw = aFx.w * uWind;
  if (sw > 0.0) {
    float ph = uTime * 1.3 + ip.x * 0.35 + ip.z * 0.27;
    float k = sw * 0.055 * max(position.y, 0.0);
    #ifndef USE_INSTANCING
      k = sw * 0.05;
    #endif
    transformed.x += (sin(ph) + 0.4 * sin(ph * 2.7 + position.y * 2.0)) * k;
    transformed.z += cos(ph * 0.8 + 1.3) * k * 0.7;
  }`;

const NOISE = /* glsl */ `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }`;

/** Standard lighting plus: seasons on leaves, lit windows at night, snow, rain, paving and grass detail. */
export function cityMaterial(u: CityUniforms, o: { tintable?: boolean } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, envMapIntensity: 1 });
  m.customProgramCacheKey = () => 'gitopolis-city';
  void o;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${GROW_PARS}\nattribute vec4 aCol; attribute vec4 aFx; varying vec4 vCol; varying vec4 vFx; varying vec3 vW; varying vec3 vWN;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${GROW}\n${SWAY}\nvCol = aCol; vFx = vec4(aFx.x, aFx.y, floor(aFx.z * 255.0 + 0.5), aFx.w);`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vec4 wq = vec4(transformed, 1.0); vec3 wn = objectNormal;
        #ifdef USE_INSTANCING
          wq = instanceMatrix * wq; wn = mat3(instanceMatrix) * wn;
        #endif
        vW = wq.xyz; vWN = normalize(mat3(modelMatrix) * wn);`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}
        varying vec4 vCol; varying vec4 vFx; varying vec3 vW; varying vec3 vWN; varying float vOwner;
        uniform float uNight, uSnow, uWet, uSel, uPulse, uTime; uniform vec3 uLeafA0, uLeafA1, uLeafB0, uLeafB1, uGrass, uWarm;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 base = pow(vCol.rgb, vec3(2.2));
        float lum = dot(vCol.rgb, vec3(0.3, 0.55, 0.15));
        int kind = int(vFx.z + 0.5);
        if (kind == 1) base = mix(uLeafA0, uLeafA1, smoothstep(0.34, 0.86, lum));
        else if (kind == 2) base = mix(uLeafB0, uLeafB1, smoothstep(0.34, 0.86, lum));
        else if (kind == 4) { float g = vn(vW.xz * 3.1) * 0.6 + vn(vW.xz * 11.0) * 0.4; base *= uGrass * (0.8 + 0.42 * g); }
        else if (kind == 5) { vec2 q = vW.xz * vec2(1.45, 1.45); q.x += 0.5 * mod(floor(q.y), 2.0); vec2 f = abs(fract(q) - 0.5); float w = fwidth(q.x) + fwidth(q.y); float j = smoothstep(0.5 - 0.035 - w, 0.5, max(f.x, f.y)) * (1.0 - smoothstep(0.15, 0.6, w)); base *= (0.93 + 0.12 * h21(floor(q))) * (1.0 - 0.24 * j); }
        else if (kind == 6) base *= 0.92 + 0.14 * vn(vW.xz * 7.0);
        else if (kind == 7) base *= 0.86 + 0.26 * vn(vW.xz * 2.4);
        float up = smoothstep(0.42, 0.86, normalize(vWN).y);
        base = mix(base, vec3(0.90, 0.94, 1.0), up * uSnow * (kind == 6 || kind == 5 ? 0.45 : 0.93));
        base *= 1.0 - 0.28 * uWet * up;
        diffuseColor.rgb = base;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vFx.x, 0.16, uWet * smoothstep(0.6, 0.95, vWN.y) * 0.75);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFx.y;')
      .replace('#include <emissivemap_fragment>', `
        float glow = vCol.a;
        vec3 em = vec3(0.0);
        if (kind == 3) em = pow(vCol.rgb, vec3(2.2)) * (0.75 + 1.7 * uNight) * (0.88 + 0.12 * sin(uTime * 1.6 + vW.y * 0.4));
        else if (glow > 0.02) { vec3 lamp = mix(uWarm, pow(vCol.rgb, vec3(2.2)), 0.2); em = lamp * glow * (0.05 + 2.3 * uNight); }
        if (uSel > -50.0 && abs(vOwner - uSel) < 0.5) em += vec3(1.0, 0.78, 0.36) * (0.035 + 0.05 * uPulse) + diffuseColor.rgb * (0.12 + 0.2 * uPulse);
        totalEmissiveRadiance = em;`);
  };
  return m;
}

export function cityDepthMaterial(u: CityUniforms) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.customProgramCacheKey = () => 'gitopolis-depth';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GROW_PARS}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${GROW}`);
  };
  return m;
}

export function waterMaterial(u: CityUniforms) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.09, metalness: 0.02, transparent: true, side: THREE.DoubleSide, envMapIntensity: 1.5 });
  m.customProgramCacheKey = () => 'gitopolis-water';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aKind; varying float vKind; varying vec2 vRiver; varying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = aKind; vRiver = uv; vW = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}
        varying float vKind; varying vec2 vRiver; varying vec3 vW; uniform float uTime, uNight, uSnow; uniform vec3 uDeep, uShallow, uFoam;
        float wave(vec2 p){ return vn(p * 0.8 + vec2(0.0, -uTime * 0.55)) * 0.6 + vn(p * 2.1 + vec2(uTime * 0.25, -uTime * 0.9)) * 0.3 + vn(p * 5.0 - uTime * 0.5) * 0.12; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float edge = min(vRiver.x, 1.0 - vRiver.x);
        float a = 0.86;
        vec3 wc;
        if (vKind < 0.5) {
          float n = wave(vW.xz);
          wc = mix(uShallow, uDeep, smoothstep(0.0, 0.42, edge + (n - 0.5) * 0.12));
          float band = smoothstep(0.62, 0.68, n) * (1.0 - smoothstep(0.70, 0.78, n));
          wc = mix(wc, uFoam, band * 0.36);
          float foam = smoothstep(0.075, 0.045, edge + (vn(vW.xz * 2.2 + uTime * 0.3) - 0.5) * 0.05);
          wc = mix(wc, uFoam, foam * 0.75);
          a = mix(0.80, 0.95, foam);
        } else {
          float st = vn(vec2(vRiver.x * 22.0, vRiver.y * 0.22 - uTime * 2.4)) * 0.6 + vn(vec2(vRiver.x * 55.0, vRiver.y * 0.5 - uTime * 3.6)) * 0.4;
          wc = mix(mix(uDeep, uShallow, 0.55), uFoam, smoothstep(0.42, 0.78, st) * (vKind > 1.5 ? 0.85 : 0.15));
          float d = vKind > 1.5 ? clamp((vRiver.y - 138.0) / 58.0, 0.0, 1.0) : 0.0;
          a = vKind > 1.5 ? (1.0 - smoothstep(0.25, 1.0, d)) * mix(0.72, 1.0, st) : 0.9;
          wc = mix(wc, uFoam, vKind > 1.5 ? smoothstep(0.0, 0.7, d) * 0.6 : 0.0);
        }
        diffuseColor = vec4(wc, a);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (vKind < 0.5) { float e = 0.12; float n0 = wave(vW.xz); vec3 wnm = normalize(vec3(n0 - wave(vW.xz + vec2(e, 0.0)), 0.55, n0 - wave(vW.xz + vec2(0.0, e)))); normal = normalize((viewMatrix * vec4(wnm, 0.0)).xyz); }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb * mix(0.10, 0.05, uNight);');
  };
  return m;
}

/* ---------- colour of the hour ---------- */
interface Key { h: number; top: number; hor: number; low: number; sun: number; si: number; amb: number; ai: number; night: number }
const TERRA_KEYS: Key[] = [
  { h: 0, top: 0x0c2350, hor: 0x2f6a94, low: 0x16406c, sun: 0x9fc4ff, si: 0.9, amb: 0x5c86c8, ai: 0.75, night: 1 },
  { h: 5, top: 0x1c3b73, hor: 0x7f9fbe, low: 0x3d739c, sun: 0xa8c4ff, si: 0.8, amb: 0x6f93cc, ai: 0.8, night: 0.9 },
  { h: 6.4, top: 0x5d9fd6, hor: 0xffc58a, low: 0xf3c99a, sun: 0xffb070, si: 2.6, amb: 0xc9d6ee, ai: 0.85, night: 0.35 },
  { h: 9, top: 0x3fa3e2, hor: 0xbde9f4, low: 0x7fd0ee, sun: 0xfff0d2, si: 3.8, amb: 0xcfeaff, ai: 1.0, night: 0 },
  { h: 13, top: 0x2f9be3, hor: 0xb4e8f7, low: 0x6ec8ef, sun: 0xfff7e6, si: 4.2, amb: 0xd4edff, ai: 1.05, night: 0 },
  { h: 16.6, top: 0x4aa6db, hor: 0xffe6ae, low: 0xa9dcdf, sun: 0xffd792, si: 4.2, amb: 0xd8e8f0, ai: 0.95, night: 0.04 },
  { h: 18.6, top: 0x4c6fb6, hor: 0xffa062, low: 0xf0a777, sun: 0xff9352, si: 3.0, amb: 0xc8b6dc, ai: 0.85, night: 0.5 },
  { h: 20, top: 0x1d3a80, hor: 0x7f8fd0, low: 0x3f5fa6, sun: 0x9db6ff, si: 1.0, amb: 0x7f97d8, ai: 0.95, night: 0.92 },
  { h: 22, top: 0x0c2350, hor: 0x2f6a94, low: 0x16406c, sun: 0x9fc4ff, si: 0.9, amb: 0x5c86c8, ai: 0.75, night: 1 },
  { h: 24, top: 0x0c2350, hor: 0x2f6a94, low: 0x16406c, sun: 0x9fc4ff, si: 0.9, amb: 0x5c86c8, ai: 0.75, night: 1 },
];
const SAKURA_KEYS: Key[] = [
  { h: 0, top: 0x1a1450, hor: 0x74509f, low: 0x36297a, sun: 0xb9b4ff, si: 0.9, amb: 0x8478d6, ai: 0.8, night: 1 },
  { h: 5, top: 0x33307c, hor: 0xc08fb8, low: 0x6f5aa8, sun: 0xc4b8ff, si: 0.8, amb: 0x9384d0, ai: 0.8, night: 0.9 },
  { h: 6.4, top: 0x7d95e4, hor: 0xffbfb0, low: 0xf7bfc0, sun: 0xffa88c, si: 2.6, amb: 0xe2d0ee, ai: 0.85, night: 0.35 },
  { h: 9, top: 0x4b93ee, hor: 0xffdcE8, low: 0x93c4f7, sun: 0xfff0e2, si: 3.8, amb: 0xe4e4ff, ai: 1.0, night: 0 },
  { h: 13, top: 0x3b86ea, hor: 0xe6e4fb, low: 0x86bcf6, sun: 0xfff8f0, si: 4.1, amb: 0xe2e8ff, ai: 1.05, night: 0 },
  { h: 16.6, top: 0x6a93ea, hor: 0xffd3cf, low: 0xb9c6f4, sun: 0xffcfa4, si: 4.0, amb: 0xe8dcf2, ai: 0.95, night: 0.05 },
  { h: 18.6, top: 0x5a4db0, hor: 0xff8f9c, low: 0xe48aa6, sun: 0xff8560, si: 3.0, amb: 0xcfa8dc, ai: 0.88, night: 0.55 },
  { h: 20, top: 0x2b2380, hor: 0xa878cc, low: 0x5f49a8, sun: 0xb8a8ff, si: 1.0, amb: 0x9a88e2, ai: 0.95, night: 0.95 },
  { h: 22, top: 0x1a1450, hor: 0x74509f, low: 0x36297a, sun: 0xb9b4ff, si: 0.9, amb: 0x8478d6, ai: 0.8, night: 1 },
  { h: 24, top: 0x1a1450, hor: 0x74509f, low: 0x36297a, sun: 0xb9b4ff, si: 0.9, amb: 0x8478d6, ai: 0.8, night: 1 },
];

export interface SkyState { top: THREE.Color; hor: THREE.Color; low: THREE.Color; sun: THREE.Color; sunInt: number; amb: THREE.Color; ambInt: number; night: number; dir: THREE.Vector3 }
export const makeSkyState = (): SkyState => ({ top: new THREE.Color(), hor: new THREE.Color(), low: new THREE.Color(), sun: new THREE.Color(), sunInt: 1, amb: new THREE.Color(), ambInt: 1, night: 0, dir: new THREE.Vector3() });
const A = new THREE.Color(), B = new THREE.Color(), GREY = new THREE.Color();
export function skyAt(theme: ThemeId, hour: number, dull: number, out: SkyState) {
  const keys = theme === 'terra' ? TERRA_KEYS : SAKURA_KEYS, h = ((hour % 24) + 24) % 24;
  let i = 0; while (i < keys.length - 2 && keys[i + 1].h <= h) i++;
  const a = keys[i], b = keys[i + 1], t = (h - a.h) / (b.h - a.h || 1), k = t * t * (3 - 2 * t);
  const col = (o: THREE.Color, x: number, y: number) => o.copy(A.setHex(x)).lerp(B.setHex(y), k);
  col(out.top, a.top, b.top); col(out.hor, a.hor, b.hor); col(out.low, a.low, b.low); col(out.sun, a.sun, b.sun); col(out.amb, a.amb, b.amb);
  const mixN = (x: number, y: number) => x + (y - x) * k;
  out.sunInt = mixN(a.si, b.si) * (1 - dull * 0.62); out.ambInt = mixN(a.ai, b.ai) * (1 + dull * 0.25); out.night = mixN(a.night, b.night);
  if (dull > 0) { const l = 0.55 * (1 - out.night) + 0.08; GREY.setRGB(l * 0.92, l * 0.98, l * 1.04); out.top.lerp(GREY, dull * 0.6); out.hor.lerp(GREY, dull * 0.45); out.low.lerp(GREY, dull * 0.45); }
  const day = h > 5.6 && h < 19.3, el = day ? 0.16 + 0.78 * Math.sin(((h - 5.6) / 13.7) * Math.PI) : 0.85, az = day ? 2.55 - ((h - 5.6) / 13.7) * 2.5 : 0.9;
  // the lit faces stay towards the default camera, which looks from +x +z
  out.dir.set(Math.cos(az) * Math.cos(el) * -1, Math.sin(el), Math.sin(az) * Math.cos(el) * 0.9 + 0.12).normalize();
}

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type Weather = 'clear' | 'cloudy' | 'rain' | 'mist' | 'snow';
const LEAVES: Record<ThemeId, Record<Season, [number, number, number, number, number]>> = {
  terra: { spring: [0x2a8a35, 0xa4e053, 0x7fae2c, 0xe0f06c, 0xffffff], summer: [0x1c7038, 0x74c646, 0x4f9430, 0xb8dc50, 0xf0fbe6], autumn: [0xb04418, 0xffb63e, 0xc98a1a, 0xffe25c, 0xf6e4b8], winter: [0x5c7d68, 0xb0c8aa, 0x8b8a6a, 0xd2ccA6, 0xdfe8dc] },
  sakura: { spring: [0xe05587, 0xffd9e6, 0xe86b98, 0xffe3ec, 0xffffff], summer: [0x25804c, 0x9fdc78, 0xd977a4, 0xffc6dc, 0xf0fae6], autumn: [0xa8221f, 0xff8b3e, 0xd9771f, 0xffd052, 0xf6e6c6], winter: [0xa390a8, 0xf4e8f2, 0xb9a5b8, 0xf6ebf3, 0xe2e2ec] },
};
const WATER: Record<ThemeId, [number, number]> = { terra: [0x0c8aa6, 0x5fdcd2], sakura: [0x2272cf, 0x86d2f5] };
export function applySeason(u: CityUniforms, theme: ThemeId, season: Season, weather: Weather) {
  const [a0, a1, b0, b1, g] = LEAVES[theme][season];
  u.uLeafA0.value.setHex(a0); u.uLeafA1.value.setHex(a1); u.uLeafB0.value.setHex(b0); u.uLeafB1.value.setHex(b1); u.uGrass.value.setHex(g);
  u.uSnow.value = weather === 'snow' ? 1 : season === 'winter' ? 0.8 : 0; u.uWet.value = weather === 'rain' ? 1 : 0; u.uWind.value = weather === 'rain' ? 1.8 : 1;
  u.uDeep.value.setHex(WATER[theme][0]); u.uShallow.value.setHex(WATER[theme][1]);
  u.uWarm.value.setHex(theme === 'terra' ? 0xffbf62 : 0xffa24a);
}

export function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: true,
    uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, dir: { value: new THREE.Vector3() }, night: { value: 0 }, cosmic: { value: 0 }, time: { value: 0 }, tint: { value: new THREE.Color(0x9a5bd6) } },
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 d; uniform vec3 top, hor, low, sun, dir, tint; uniform float night, cosmic, time; ${NOISE}
      void main(){ vec3 v = normalize(d); float y = v.y;
        vec3 c = y > 0.0 ? mix(hor, top, pow(smoothstep(0.0, 0.85, y), 0.72)) : mix(hor, low, smoothstep(0.02, 0.34, -y));
        float s = max(dot(v, dir), 0.0);
        float disc = smoothstep(0.9988, 0.9994, s);
        c += sun * (pow(s, 7.0) * 0.16 + pow(s, 90.0) * 0.32) * (1.0 - night * 0.6);
        c = mix(c, night > 0.6 ? vec3(1.0, 0.98, 0.9) : sun * 1.8, disc);
        float st = max(night, cosmic * 0.85);
        if (st > 0.02) {
          vec2 q = vec2(atan(v.z, v.x) * 60.0, asin(clamp(y, -1.0, 1.0)) * 60.0); vec2 id = floor(q); float r = h21(id); vec2 o = fract(q) - 0.5 - (vec2(h21(id + 3.1), h21(id + 7.7)) - 0.5) * 0.6;
          float star = step(0.90, r) * smoothstep(0.11 * r, 0.0, length(o)) * (0.6 + 0.4 * sin(time * 2.0 + r * 80.0));
          c += star * st * vec3(1.0, 0.95, 0.88) * smoothstep(-0.35, 0.15, y) * 1.3;
          float nb = vn(v.xz * 3.0 + v.y * 2.0) * 0.6 + vn(v.xz * 7.0 - v.y * 5.0) * 0.4;
          c = mix(c, tint * (0.5 + nb), cosmic * smoothstep(0.46, 0.85, nb) * 0.5);
        }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
