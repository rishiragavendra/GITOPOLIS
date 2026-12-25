'use client';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Rng } from '@/lib/random';
import { useApp } from '@/stores/app';
import { MeshBuilder } from '../gen/mesh';
import { toGeometry } from './city';
import { makeSkyState, skyAt, skyMaterial, type SkyState } from './materials';

/** Shared with the city uniforms each frame. */
export const sky: SkyState = makeSkyState();
export const clock = { hour: 9.6 };
const DULL = { clear: 0, cloudy: 0.55, rain: 0.9, mist: 0.6, snow: 0.6 } as const;

export function Atmosphere({ shadow, level, center = [0, 0], reach = 96, still }: { shadow: number; level: number; center?: [number, number]; reach?: number; still: boolean }) {
  const { scene, gl } = useThree();
  const theme = useApp((s) => s.theme);
  const light = useRef<THREE.DirectionalLight>(null!), hemi = useRef<THREE.HemisphereLight>(null!);
  const mat = useMemo(() => skyMaterial(), []);
  const env = useMemo(() => { const pm = new THREE.PMREMGenerator(gl), sc = new THREE.Scene(), m = skyMaterial(); m.depthTest = false; sc.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), m)); return { pm, sc, m, rt: null as THREE.WebGLRenderTarget | null, key: '', at: 0 }; }, [gl]);
  useEffect(() => () => { env.rt?.dispose(); env.pm.dispose(); env.m.dispose(); mat.dispose(); }, [env, mat]);
  useEffect(() => { scene.fog = new THREE.FogExp2(0xffffff, 0.0012); return () => { scene.fog = null; scene.environment = null; }; }, [scene]);

  useFrame((st, dt) => {
    const s = useApp.getState();
    if (s.cycle && !still) clock.hour = (clock.hour + Math.min(dt, 0.05) * 0.4) % 24;
    else { let d = s.hour - clock.hour; if (d > 12) d -= 24; if (d < -12) d += 24; clock.hour = (clock.hour + d * (1 - Math.exp(-4 * Math.min(dt, 0.05))) + 24) % 24; }
    const dull = DULL[s.weather];
    skyAt(s.theme, clock.hour, dull, sky);
    const u = mat.uniforms;
    u.top.value.copy(sky.top); u.hor.value.copy(sky.hor); u.low.value.copy(sky.low); u.sun.value.copy(sky.sun); u.dir.value.copy(sky.dir); u.night.value = sky.night; u.time.value = st.clock.elapsedTime;
    u.cosmic.value += ((level >= 11 ? 0.9 : level >= 9 ? 0.28 : 0) - u.cosmic.value) * 0.03; u.tint.value.setHex(s.theme === 'terra' ? 0x2fa39a : 0xb45fd8);
    const L = light.current; L.position.set(center[0] + sky.dir.x * 160, sky.dir.y * 160, center[1] + sky.dir.z * 160); L.target.position.set(center[0], 0, center[1]); L.target.updateMatrixWorld(); L.color.copy(sky.sun); L.intensity = sky.sunInt * 0.78;
    hemi.current.color.copy(sky.amb); hemi.current.groundColor.setHex(s.theme === 'terra' ? 0x8fa065 : 0xb59aa8).multiplyScalar(1 - sky.night * 0.65); hemi.current.intensity = sky.ambInt * 1.15;
    const fog = scene.fog as THREE.FogExp2; if (fog) { fog.color.copy(sky.hor).lerp(sky.low, 0.35); const to = (s.weather === 'mist' ? 0.0072 : s.weather === 'rain' ? 0.0019 : s.weather === 'snow' ? 0.003 : 0.0011) * Math.min(1, 250 / Math.max(60, st.camera.position.length())); fog.density += (to - fog.density) * 0.05; }
    const key = `${theme}${Math.round(clock.hour * 3)}${s.weather}`;
    if (key !== env.key && st.clock.elapsedTime - env.at > 0.25) {
      env.key = key; env.at = st.clock.elapsedTime; for (const k of ['top', 'hor', 'low', 'sun', 'dir'] as const) env.m.uniforms[k].value.copy(u[k].value); env.m.uniforms.night.value = Math.min(0.55, sky.night);
      const old = env.rt; env.rt = env.pm.fromScene(env.sc, 0.02, 0.1, 100); scene.environment = env.rt.texture; old?.dispose();
    }
    scene.environmentIntensity = 0.42 * (1 - sky.night * 0.45);
  });

  return (
    <>
      <mesh material={mat} frustumCulled={false} renderOrder={-10}><sphereGeometry args={[900, 40, 24]} /></mesh>
      <hemisphereLight ref={hemi} />
      <directionalLight key={`${shadow}-${reach}`} ref={light} castShadow={shadow > 0} shadow-mapSize={[shadow || 512, shadow || 512]} shadow-bias={-0.0006} shadow-normalBias={0.09} shadow-radius={3}>
        <orthographicCamera attach="shadow-camera" args={[-reach, reach, reach, -reach, 20, 340]} />
      </directionalLight>
    </>
  );
}

/** Rounded toy-like clouds that drift below and around the model, plus far mountains rising out of them. */
export function Horizon({ level, still, clear = 105 }: { level: number; still: boolean; /** radius kept free of clouds */ clear?: number }) {
  const theme = useApp((s) => s.theme), weather = useApp((s) => s.weather);
  const clouds = useRef<THREE.InstancedMesh>(null!), planets = useRef<THREE.Group>(null!);
  const seeds = useMemo(() => {
    const r = new Rng('clouds'), out: { x: number; y: number; z: number; s: number; v: number; puffs: [number, number, number, number][] }[] = [];
    for (let i = 0; i < 46; i++) {
      const low = i < 34, a = r.range(0, 6.283), R = low ? r.range(110, 420) : r.range(130, 300);
      out.push({ x: Math.cos(a) * R, y: low ? r.range(-92, -46) : r.range(26, 84), z: Math.sin(a) * R, s: low ? r.range(9, 19) : r.range(3.4, 6.4), v: r.range(0.35, 1) * (low ? 1 : 1.5), puffs: Array.from({ length: 7 }, (_, k) => [(k - 3) * 0.78 + r.range(-0.2, 0.2), r.range(-0.05, 0.42) * (1 - Math.abs(k - 3) / 4) * 1.7, r.range(-0.55, 0.55), (1 - Math.abs(k - 3) / 5) * r.range(0.8, 1.1)] as [number, number, number, number]) });
    }
    return out;
  }, []);
  const n = seeds.length * 7;
  const cloudMat = useMemo(() => new THREE.MeshLambertMaterial({ color: 0xffffff, fog: true }), []);
  const cloudGeo = useMemo(() => new THREE.SphereGeometry(1, 18, 12), []);
  const hills = useMemo(() => {
    const b = new MeshBuilder(), r = new Rng(`hills:${theme}`);
    const peak = (x: number, z: number, R: number, H: number, snow: boolean, c: number[], jag: number) => {
      const o = r.range(0, 6); b.at(x, -120, z);
      b.lathe(0, 0, 0, [[R, 0], [R * 0.74, H * 0.2], [R * 0.5, H * 0.42], [R * 0.3, H * 0.66], [R * 0.17, H * 0.84], [R * (snow ? 0.09 : 0.06), H * 0.97], [0, H * (snow ? 0.95 : 1.02)]], 40, { c: c[0], r: 1 }, { colors: snow ? [c[0], c[0], c[1], c[2], 0xffffff, 0xffffff, 0xf2f4ff] : [c[0], c[0], c[1], c[1], c[2], c[2], c[2]], ripple: (a, k) => 1 + jag * (Math.sin(a * 5 + o) * 0.5 + Math.sin(a * 11 + o * 2) * 0.3 + (k === 3 ? Math.sin(a * 17) * 0.35 : 0)) });
    };
    if (theme === 'sakura') { peak(-430, -330, 330, 300, true, [0x5f7fc4, 0x7d9ad8, 0xb9cdf0], 0.05); for (let i = 0; i < 9; i++) { const a = 2.2 + i * 0.36 + r.range(-0.1, 0.1), R = r.range(420, 560); peak(Math.cos(a) * R, Math.sin(a) * R, r.range(110, 190), r.range(90, 160), false, [0x7f86c0, 0x9c98cc, 0xc6b4dc], 0.1); } }
    else for (let i = 0; i < 13; i++) { const a = 1.9 + i * 0.27 + r.range(-0.1, 0.1), R = r.range(380, 560); peak(Math.cos(a) * R, Math.sin(a) * R, r.range(100, 200), r.range(100, 215), false, i % 3 ? [0x4f9a7c, 0x6fb592, 0x9bd0a4] : [0x3f8a8a, 0x5fa9a4, 0x95cdc0], 0.12); }
    return toGeometry(b.finish());
  }, [theme]);
  const hillMat = useMemo(() => {
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: true,
      uniforms: { hor: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, dir: { value: new THREE.Vector3() }, night: { value: 0 } },
      vertexShader: 'attribute vec4 aCol; varying vec3 c; varying float y; varying vec3 n; void main(){ c = pow(aCol.rgb, vec3(2.2)); y = position.y; n = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 c; varying float y; varying vec3 n; uniform vec3 hor, sun, dir; uniform float night; void main(){ float l = 0.55 + 0.55 * max(0.0, dot(normalize(n), dir)); vec3 k = c * l * mix(vec3(1.0), sun, 0.45) * (1.0 - night * 0.72); float haze = 1.0 - smoothstep(-40.0, 150.0, y) * 0.7; gl_FragColor = vec4(mix(k, hor, haze), smoothstep(-62.0, 34.0, y));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    });
    return m;
  }, []);
  useEffect(() => () => { hills.dispose(); }, [hills]);
  useEffect(() => () => { hillMat.dispose(); cloudMat.dispose(); cloudGeo.dispose(); }, [hillMat, cloudMat, cloudGeo]);

  const M = useMemo(() => new THREE.Matrix4(), []), tint = useMemo(() => new THREE.Color(), []);
  useFrame((st) => {
    const t = still ? 0 : st.clock.elapsedTime, im = clouds.current, thick = weather === 'clear' ? 1 : 1.35;
    let k = 0;
    for (const c of seeds) { let x = c.x + t * c.v * 1.4; x = ((((x + 430) % 860) + 860) % 860) - 430; const near = Math.max(0, 1 - Math.hypot(x, c.z) / clear), fade = Math.min(1, (430 - Math.abs(x)) / 60), y = c.y - (c.y < 0 ? near * (clear > 105 ? 90 : 26) : -near * (clear > 105 ? 140 : 22)); for (const p of c.puffs) { const s = c.s * p[3] * thick * fade; M.makeScale(s * 1.15, s * 0.82, s); M.setPosition(x + p[0] * c.s, y + p[1] * c.s, c.z + p[2] * c.s); im.setMatrixAt(k++, M); } }
    im.instanceMatrix.needsUpdate = true;
    tint.copy(sky.hor).lerp(sky.sun, 0.3); cloudMat.color.setRGB(1, 1, 1).lerp(tint, 0.25 + sky.night * 0.45); cloudMat.emissive.copy(sky.hor).multiplyScalar(0.34 - sky.night * 0.12);
    hillMat.uniforms.hor.value.copy(sky.hor).lerp(sky.low, 0.3); hillMat.uniforms.sun.value.copy(sky.sun); hillMat.uniforms.dir.value.copy(sky.dir); hillMat.uniforms.night.value = sky.night;
    if (planets.current) planets.current.rotation.y = t * 0.004;
  });
  return (
    <>
      <mesh geometry={hills} material={hillMat} frustumCulled={false} renderOrder={-5} />
      <instancedMesh ref={clouds} args={[cloudGeo, cloudMat, n]} frustumCulled={false} />
      {level >= 9 && <group ref={planets}><Planet p={[-330, 235, -300]} r={level >= 11 ? 62 : 34} a={theme === 'terra' ? 0x3fa58f : 0xe58fb6} b={theme === 'terra' ? 0xd9f2c4 : 0xfff0e2} ring={level >= 11} />{level >= 11 && <><Planet p={[60, 300, -420]} r={26} a={0x5a7fd6} b={0xcfe8ff} /><Planet p={[-460, 130, 40]} r={18} a={0xe9a24f} b={0xffe6b0} /></>}</group>}
    </>
  );
}

function Planet({ p, r, a, b, ring }: { p: [number, number, number]; r: number; a: number; b: number; ring?: boolean }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { a: { value: new THREE.Color(a) }, b: { value: new THREE.Color(b) }, hor: { value: new THREE.Color() }, night: { value: 0 } },
    vertexShader: 'varying vec3 n; varying vec3 q; void main(){ n = normalize(normalMatrix * normal); q = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 n; varying vec3 q; uniform vec3 a, b, hor; uniform float night; void main(){ float s = 0.5 + 0.5 * sin(q.y * 14.0 + sin(q.x * 5.0 + q.z * 3.0) * 1.4); vec3 c = mix(a, b, s * 0.75); float l = clamp(dot(n, normalize(vec3(0.7, 0.5, 0.5))), 0.0, 1.0); c *= 0.18 + 1.05 * l; float rim = pow(1.0 - max(n.z, 0.0), 2.5); c += b * rim * 0.45; gl_FragColor = vec4(mix(c, hor, (1.0 - night) * 0.45), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  }), [a, b]);
  useFrame(() => { mat.uniforms.hor.value.copy(sky.top).lerp(sky.hor, 0.4); mat.uniforms.night.value = sky.night; });
  useEffect(() => () => mat.dispose(), [mat]);
  return <group position={p}><mesh material={mat}><sphereGeometry args={[r, 48, 32]} /></mesh>{ring && <mesh rotation={[1.25, 0.3, 0]}><ringGeometry args={[r * 1.35, r * 1.95, 96]} /><meshBasicMaterial color={b} transparent opacity={0.5} side={THREE.DoubleSide} fog={false} /></mesh>}</group>;
}

/** Petals, seeds, rain and snow, all moved on the GPU from one seed each. */
export function Particles({ count, still }: { count: number; still: boolean }) {
  const theme = useApp((s) => s.theme), weather = useApp((s) => s.weather), season = useApp((s) => s.season);
  const kind = weather === 'rain' ? 2 : weather === 'snow' ? 3 : theme === 'sakura' && season === 'spring' ? 0 : season === 'winter' ? 3 : 1;
  const n = kind === 2 ? count * 3 : kind === 3 ? count * 2 : count;
  const geo = useMemo(() => { const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.attributes = { position: q.attributes.position, uv: q.attributes.uv }; const r = new Rng(77), s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = r.next(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n; return g; }, [n]);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { t: { value: 0 }, kind: { value: 0 }, a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, night: { value: 0 }, gust: { value: 0 } },
    vertexShader: `attribute vec4 seed; uniform float t, kind, gust; varying vec2 q; varying float s, fade;
      void main(){ q = uv; s = seed.w; vec3 box = vec3(170.0, 62.0, 190.0);
        float fall = kind > 2.5 ? 2.6 : kind > 1.5 ? 46.0 : kind > 0.5 ? 0.9 : 1.7; vec3 wind = vec3(2.6 + gust * 40.0, 0.0, 1.3);
        vec3 p = seed.xyz * box + vec3(wind.x * t, -fall * t * (0.7 + 0.6 * seed.w), wind.z * t); p.x += sin(t * 0.8 + seed.w * 40.0) * 1.8; p = mod(p, box) - vec3(box.x * 0.5, 2.0, box.z * 0.5);
        fade = smoothstep(0.0, 6.0, p.y + 2.0) * smoothstep(60.0, 48.0, p.y);
        vec3 o;
        if (kind > 1.5 && kind < 2.5) { vec3 r = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0])); o = r * position.x * 0.045 + vec3(0.06, 1.0, 0.03) * position.y * 1.9; }
        else if (kind > 2.5) { vec4 mv = viewMatrix * vec4(p, 1.0); mv.xy += position.xy * (0.16 + 0.16 * seed.w); gl_Position = projectionMatrix * mv; return; }
        else { float a = t * (1.0 + seed.w * 2.0) + seed.x * 30.0; float ca = cos(a), sa = sin(a), cb = cos(a * 0.7), sb = sin(a * 0.7); vec3 l = vec3(position.x, position.y * 0.72, 0.0) * (0.34 + 0.24 * seed.w); l.yz = mat2(ca, sa, -sa, ca) * l.yz; l.xz = mat2(cb, sb, -sb, cb) * l.xz; o = l; }
        gl_Position = projectionMatrix * viewMatrix * vec4(p + o, 1.0); }`,
    fragmentShader: `varying vec2 q; varying float s, fade; uniform float kind, night; uniform vec3 a, b;
      void main(){ vec2 p = q * 2.0 - 1.0; float al; vec3 c = mix(a, b, s);
        if (kind > 1.5 && kind < 2.5) al = 0.34 * (1.0 - abs(p.x)); else if (kind > 2.5) al = smoothstep(1.0, 0.3, length(p)) * 0.9;
        else { float w = 0.75 * sqrt(max(0.0, 1.0 - p.y * p.y)) * (0.7 + 0.3 * p.y); float notch = kind < 0.5 ? smoothstep(0.0, 0.12, abs(p.x) + (0.86 - p.y) * 0.9) : 1.0; al = smoothstep(w, w - 0.12, abs(p.x)) * notch; }
        if (al * fade < 0.02) discard; gl_FragColor = vec4(c * (1.0 - night * 0.45), al * fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }), []);
  useEffect(() => { const c = kind === 0 ? [0xffb3cb, 0xffe6ee] : kind === 2 ? [0xd8ecff, 0xffffff] : kind === 3 ? [0xffffff, 0xf2f7ff] : season === 'autumn' ? [0xe8702a, 0xffc94a] : theme === 'terra' ? [0x9bd34e, 0xf6f3b4] : [0x8fcf72, 0xffd2e0]; mat.uniforms.kind.value = kind; mat.uniforms.a.value.setHex(c[0]); mat.uniforms.b.value.setHex(c[1]); }, [kind, season, theme, mat]);
  useEffect(() => () => geo.dispose(), [geo]);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame((_, dt) => { if (!still) mat.uniforms.t.value += Math.min(dt, 0.05) * (1 + gust.v * 3); mat.uniforms.night.value = sky.night; mat.uniforms.gust.value = 0; });
  return <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={5} />;
}
/** Raised for a moment during a theme change so the particles sweep across the city. */
export const gust = { v: 0 };

export function Birds({ still, n = 16 }: { still: boolean; n?: number }) {
  const theme = useApp((s) => s.theme);
  const geo = useMemo(() => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0.5, 0, 0, -0.4, -1.3, 0, -0.3, 0, 0, 0.5, 1.3, 0, -0.3, 0, 0, -0.4]), 3)); const r = new Rng(5), s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = r.next(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n; return g; }, [n]);
  const mat = useMemo(() => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: 0 }, c: { value: new THREE.Color() } }, vertexShader: 'attribute vec4 seed; uniform float t; void main(){ float flock = floor(seed.w * 3.0); float a = t * (0.09 + 0.02 * flock) + flock * 2.1 + seed.x * 0.26; float R = 52.0 + flock * 14.0 + seed.y * 9.0; vec3 p = vec3(cos(a) * R, 30.0 + flock * 7.0 + seed.z * 6.0 + sin(t * 0.5 + seed.x * 9.0), sin(a) * R); vec3 f = vec3(-sin(a), 0.0, cos(a)); vec3 r = vec3(f.z, 0.0, -f.x); vec3 l = position * 0.8; l.y += abs(l.x) * sin(t * 8.0 + seed.y * 20.0) * 0.55; gl_Position = projectionMatrix * viewMatrix * vec4(p + r * l.x + vec3(0.0, l.y, 0.0) + f * l.z, 1.0); }', fragmentShader: `uniform vec3 c; void main(){ gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }` }), []);
  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
  useFrame((_, dt) => { if (!still) mat.uniforms.t.value += Math.min(dt, 0.05); mat.uniforms.c.value.setHex(theme === 'terra' ? 0xffffff : 0xfff2f4).multiplyScalar(1 - sky.night * 0.7); });
  return <mesh geometry={geo} material={mat} frustumCulled={false} />;
}
