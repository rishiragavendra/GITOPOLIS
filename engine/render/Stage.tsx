'use client';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, DepthOfField, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import * as THREE from 'three';
import { useApp } from '@/stores/app';
import { MONTHS } from '@/lib/calendar/dates';
import { Atmosphere, Birds, Horizon, Particles } from './Atmosphere';
import { CameraRig, type Framing } from './CameraRig';
import { CityLayer, type CitySpec, live, mainCity, pick } from './CityLayer';
import { autoPreset, gpuName, type Preset, PRESETS } from './quality';
import FlatCity from './FlatCity';

export interface Metrics { fps: number; ms: number; calls: number; tris: number; objects: number; res: string; preset: string; gen: number }
export const metrics: Metrics = { fps: 0, ms: 0, calls: 0, tris: 0, objects: 0, res: '', preset: '', gen: 0 };
let canvasEl: HTMLCanvasElement | null = null;
/** The picture on screen right now, straight from the renderer. */
export const stageCanvas = () => canvasEl;

const subscribeMotion = (f: () => void) => { const m = matchMedia('(prefers-reduced-motion: reduce)'); m.addEventListener('change', f); return () => m.removeEventListener('change', f); };
export function useStill() {
  const system = useSyncExternalStore(subscribeMotion, () => matchMedia('(prefers-reduced-motion: reduce)').matches, () => false), own = useApp((s) => s.reducedMotion);
  return own ?? system;
}

/** Judges by median frame time, lowers resolution in steps, and stops if a step did not help. */
function Governor({ preset, active }: { preset: Preset; active: boolean }) {
  const { gl, setDpr } = useThree(), s = useRef({ bag: [] as number[], ratio: 0, trial: null as { med: number; ratio: number } | null, done: false, last: 0, frames: 0, acc: 0 });
  useEffect(() => { const r = Math.min(preset.dpr, devicePixelRatio); s.current = { bag: [], ratio: r, trial: null, done: false, last: 0, frames: 0, acc: 0 }; setDpr(r); }, [preset, setDpr]);
  useEffect(() => { gl.info.autoReset = false; }, [gl]);
  useFrame(() => {
    const q = s.current, now = performance.now(), ms = q.last ? now - q.last : 16; q.last = now;
    q.frames++; q.acc += ms;
    if (q.acc > 500) { metrics.fps = Math.round((q.frames * 1000) / q.acc); metrics.ms = Math.round((q.acc / q.frames) * 10) / 10; q.frames = 0; q.acc = 0; metrics.calls = gl.info.render.calls; metrics.tris = gl.info.render.triangles; metrics.objects = gl.info.memory.geometries; const v = gl.getDrawingBufferSize(new THREE.Vector2()); metrics.res = `${v.x}×${v.y}`; metrics.preset = preset.name; }
    gl.info.reset();
    if (!active || q.done || ms > 250 || live.loading) return;
    q.bag.push(ms); if (q.bag.length < 50) return;
    const med = q.bag.sort((a, b) => a - b)[25]; q.bag = [];
    if (q.trial) { if (med > q.trial.med * 0.9) { q.ratio = q.trial.ratio; setDpr(q.ratio); q.done = true; } q.trial = null; }
    else if (med > 23 && q.ratio > 0.7) { q.trial = { med, ratio: q.ratio }; q.ratio = Math.max(0.7, q.ratio * 0.8); setDpr(q.ratio); }
  }, -5);
  return null;
}

function Picker({ onPick }: { onPick: (r: ReturnType<typeof pick>) => void }) {
  const { gl, camera } = useThree();
  useEffect(() => {
    const el = gl.domElement; let x = 0, y = 0, t = 0;
    const ndc = (e: PointerEvent) => { const r = el.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1] as const; };
    const down = (e: PointerEvent) => { x = e.clientX; y = e.clientY; t = performance.now(); };
    const up = (e: PointerEvent) => { if (Math.hypot(e.clientX - x, e.clientY - y) < 6 && performance.now() - t < 500) onPick(pick(camera, ...ndc(e))); };
    let last = 0; const move = (e: PointerEvent) => { if (e.buttons || e.pointerType === 'touch' || performance.now() - last < 70) return; last = performance.now(); el.style.cursor = pick(camera, ...ndc(e)) ? 'pointer' : 'grab'; };
    el.addEventListener('pointerdown', down); el.addEventListener('pointerup', up); el.addEventListener('pointermove', move);
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointerup', up); el.removeEventListener('pointermove', move); };
  }, [gl, camera, onPick]);
  return null;
}

/** Month names standing over their districts, drawn on canvas so exports keep them. */
function Labels({ specs }: { specs: CitySpec[] }) {
  const on = useApp((s) => s.labels), theme = useApp((s) => s.theme), g = useRef<THREE.Group>(null!);
  useEffect(() => {
    const grp = g.current; if (!on) return; const made: { dispose(): void }[] = []; let alive = true;
    const build = () => {
      const m = mainCity(); if (!m) { if (alive) setTimeout(build, 300); return; }
      for (const d of m.city.data.districts) {
        if (!d.key) continue; const c = document.createElement('canvas'); c.width = 384; c.height = 96; const x = c.getContext('2d')!; x.font = `700 46px ${getComputedStyle(document.body).fontFamily}`; const text = MONTHS[d.month], w = x.measureText(text).width + 56;
        x.fillStyle = theme === 'terra' ? '#fbfdf0' : '#fff7f8'; x.beginPath(); x.roundRect((384 - w) / 2, 12, w, 70, 18); x.fill(); x.fillStyle = theme === 'terra' ? '#6cb43a' : '#e2436f'; x.beginPath(); x.roundRect((384 - w) / 2, 70, w, 12, [0, 0, 18, 18]); x.fill(); x.fillStyle = '#17302a'; x.textAlign = 'center'; x.fillText(text, 192, 59);
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const mt = new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, fog: false, toneMapped: false }); const sp = new THREE.Sprite(mt); sp.position.set(d.x, d.y + 15, d.z); sp.scale.set(17, 4.25, 1); sp.renderOrder = 20; grp.add(sp); made.push(t, mt);
      }
    };
    build(); return () => { alive = false; grp.clear(); made.forEach((d) => d.dispose()); };
  }, [on, theme, specs]);
  return <group ref={g} />;
}

export interface StageProps {
  specs: CitySpec[]; interactive?: boolean; reveal?: boolean; framing?: Framing; scrollDriven?: () => Framing; className?: string; onPick?: (r: ReturnType<typeof pick>) => void; onPhase?: (p: 'generating' | 'building' | 'ready', ms?: number) => void; label: string;
}

export default function Stage({ specs, interactive = true, reveal = true, framing, scrollDriven, className, onPick, onPhase, label }: StageProps) {
  const quality = useApp((s) => s.quality), still = useStill(), mode = useApp((s) => s.mode);
  const [env, setEnv] = useState<{ ok: boolean; auto: Exclude<typeof quality, 'auto'> } | null>(null), [lost, setLost] = useState(false);
  useEffect(() => { queueMicrotask(() => setEnv({ ok: gpuName() !== null, auto: autoPreset() })); return () => { canvasEl = null; }; }, []);
  const flatReady = useMemo(() => () => onPhase?.('ready'), [onPhase]);
  const preset = useMemo(() => { const base = PRESETS[quality === 'auto' ? (env?.auto ?? 'medium') : quality]; return specs.length > 1 ? { ...base, detail: Math.min(1, base.detail), density: base.density * 0.5, traffic: base.traffic * 0.6, shadow: Math.min(2048, base.shadow), ao: false } : base; }, [quality, env, specs.length]);
  if (!env) return <div className={className} aria-hidden />;
  if (!env.ok || lost) return <div className={className}><FlatCity specs={specs} label={label} onPick={onPick} onReady={flatReady} /></div>;
  const composer = preset.bloom || preset.ao, top = Math.max(...specs.map((s) => s.analysis.civ.level)), two = specs.length > 1;
  return (
    <div className={className} role="img" aria-label={label}>
      <Canvas shadows={preset.shadow > 0 ? { type: THREE.PCFShadowMap } : false} dpr={Math.min(preset.dpr, 2)} camera={{ fov: 30, near: 0.6, far: 1900, position: [150, 120, 170] }}
        gl={{ antialias: !composer, powerPreference: 'high-performance', preserveDrawingBuffer: true, stencil: false }}
        onCreated={({ gl }) => { canvasEl = gl.domElement; gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1; gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setLost(true); }); }}>
        <Governor preset={preset} active={quality === 'auto'} />
        <Atmosphere shadow={preset.shadow} level={top} still={still} reach={two ? 160 : 96} />
        <Horizon level={top} still={still} clear={two ? 215 : 105} />
        <Particles count={preset.particles} still={still} />
        <Birds still={still} />
        {specs.map((s, i) => <CityLayer key={s.id} spec={s} offset={two ? (i ? 84 : -84) : 0} preset={preset} reveal={reveal} still={still} onPhase={(p, ms) => { if (ms) metrics.gen = ms; if (i === 0) onPhase?.(p, ms); }} />)}
        <Labels specs={specs} />
        <CameraRig span={specs.length} level={top} framing={framing} scrollDriven={scrollDriven} interactive={interactive} still={still} />
        {interactive && onPick && mode !== 'walk' && <Picker onPick={onPick} />}
        {composer && <EffectComposer multisampling={0} enableNormalPass={false}>
          {preset.ao ? <N8AO aoRadius={2.6} distanceFalloff={1.2} intensity={2.4} halfRes={preset.name !== 'ultra'} quality="medium" color={new THREE.Color('#2a1c3a')} /> : <></>}
          {preset.dof && (mode === 'flyover' || mode === 'street') ? <DepthOfField focusDistance={0.03} focalLength={0.06} bokehScale={2.2} height={540} /> : <></>}
          <Bloom luminanceThreshold={1.05} luminanceSmoothing={0.25} intensity={0.55} mipmapBlur radius={0.62} />
          <Vignette offset={0.32} darkness={0.32} />
          <ToneMapping mode={ToneMappingMode.NEUTRAL} />
          <SMAA />
        </EffectComposer>}
      </Canvas>
    </div>
  );
}
