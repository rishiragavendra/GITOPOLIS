'use client';
import { CameraControls, CameraControlsImpl } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useApp } from '@/stores/app';
import { heightAt, place, RIVER, U, V, type Warp } from '../gen/layout';
import { deckHeight, zoneAt } from '../gen/ground';
import { live, mainCity } from './CityLayer';

export interface Framing { /** moves the city on screen, as a fraction of the view */ x?: number; y?: number; zoom?: number; spin?: number; tilt?: number }
const DIR = new THREE.Vector3(1, 0.7, 1.16).normalize();

/** Undo the street warp, to know which plan cell a world point is in. */
export function toPlan(x: number, z: number, w: Warp): [number, number] {
  let u = x + U / 2, v = z + V / 2;
  for (let i = 0; i < 6; i++) { const env = Math.sin((Math.PI * Math.min(U, Math.max(0, u))) / U) * Math.sin((Math.PI * Math.min(V, Math.max(0, v))) / V); const nu = x + U / 2 - w.a * env * Math.sin((v / V) * 6.9 + w.p), nv = z + V / 2 - w.b * env * Math.sin((u / U) * 6.3 + w.q); u = nu; v = nv; }
  return [u, v];
}

export function CameraRig({ span = 1, level = 1, framing, interactive, still, scrollDriven }: { span?: number; level?: number; framing?: Framing; interactive: boolean; still: boolean; scrollDriven?: () => Framing }) {
  const ref = useRef<CameraControls>(null!), { size, gl, camera } = useThree();
  const mode = useApp((s) => s.mode), focus = useApp((s) => s.focus), resetAt = useApp((s) => s.resetAt), autoRotate = useApp((s) => s.autoRotate);
  const idle = useRef(0), t0 = useRef(0), stop = useRef(-1), walk = useRef({ x: 0, z: 0, yaw: 0, pitch: 0, y: 0 }), keys = useRef(new Set<string>());
  const aspect = size.width / size.height;
  const lift = span > 1 ? 4 : level >= 10 ? 17 : level >= 8 ? 9 : 4, dist = (span > 1 ? 430 : level >= 10 ? 282 : level >= 8 ? 250 : 236) * Math.max(1, (span > 1 ? 1.9 : aspect < 0.8 ? 1.02 : 1.32) / aspect);
  const custom = mode === 'flyover' || mode === 'walk';

  const paths = useMemo(() => ({ p: new THREE.Vector3(), q: new THREE.Vector3(), l: new THREE.Vector3(120, 100, 140), at: new THREE.Vector3() }), []);

  // Mode changes
  useEffect(() => {
    const c = ref.current; if (!c) return; const go = !still; t0.current = 0; stop.current = -1; const main = mainCity()?.city.data;
    c.enabled = interactive && !custom;
    c.maxPolarAngle = mode === 'street' ? 1.52 : 1.5; c.minDistance = mode === 'street' ? 2 : 9; c.maxDistance = dist * 1.7;
    if (mode === 'orbit' || mode === 'overview') { const e = DIR.clone().multiplyScalar(dist); c.setLookAt(e.x, e.y + lift, e.z, 0, lift, 0, go); }
    if (mode === 'map') c.setLookAt(0, dist * 0.98, 0.5, 0, 0, 0, go);
    if (mode === 'street' && main) { const w = main.warp, h = heightAt(35.5, 96, w), [ex, ez] = place(34.6, 97, w), [lx, lz] = place(35.5, 90, w); c.setLookAt(ex, h + 1.9, ez, lx, h + 2.5, lz, go); }
    if (mode === 'walk' && main) { const w = main.warp, u = RIVER.bankA + 1.6, v = 92; const [x, z] = place(u, v, w); walk.current = { x, z, yaw: 0, pitch: 0.06, y: heightAt(u, v, w) + 1.5 }; }
    if (!custom) return;
    return () => { const p = camera.position, d = new THREE.Vector3(); camera.getWorldDirection(d); c.setLookAt(p.x, p.y, p.z, p.x + d.x * 30, p.y + d.y * 30, p.z + d.z * 30, false); };
  }, [mode, dist, interactive, custom, still, span, camera, resetAt, lift]);

  useEffect(() => { const c = ref.current; if (!c || !focus) return; const r = Math.max(focus.r * 3.4, 15); c.minDistance = 5; c.setLookAt(focus.x + r * 0.62, focus.y + r * 0.42 + focus.r * 0.4, focus.z + r * 0.86, focus.x, focus.y + focus.r * 0.35, focus.z, !still); idle.current = 14; }, [focus, still]);

  // First-person walking: drag to look, WASD or arrows to move
  useEffect(() => {
    if (mode !== 'walk') return; const el = gl.domElement, k = keys.current; let down = false, px = 0, py = 0;
    const kd = (e: KeyboardEvent) => { if (/^(w|a|s|d|arrow.+|shift)$/i.test(e.key) && !(e.target instanceof HTMLInputElement)) { k.add(e.key.toLowerCase()); if (e.key.startsWith('Arrow')) e.preventDefault(); } }, ku = (e: KeyboardEvent) => k.delete(e.key.toLowerCase());
    const pd = (e: PointerEvent) => { down = true; px = e.clientX; py = e.clientY; if (e.pointerType === 'touch') k.add('w'); }, pu = () => { down = false; k.delete('w'); };
    const pm = (e: PointerEvent) => { if (!down) return; walk.current.yaw += (e.clientX - px) * 0.0042; walk.current.pitch = Math.max(-0.7, Math.min(1.1, walk.current.pitch + (e.clientY - py) * 0.0034)); px = e.clientX; py = e.clientY; };
    addEventListener('keydown', kd); addEventListener('keyup', ku); el.addEventListener('pointerdown', pd); addEventListener('pointerup', pu); addEventListener('pointermove', pm);
    return () => { removeEventListener('keydown', kd); removeEventListener('keyup', ku); el.removeEventListener('pointerdown', pd); removeEventListener('pointerup', pu); removeEventListener('pointermove', pm); k.clear(); };
  }, [mode, gl]);

  const flight = useMemo(() => {
    const P = (a: number[][]) => new THREE.CatmullRomCurve3(a.map((x) => new THREE.Vector3(x[0], x[1], x[2])), true, 'centripetal');
    return { // establishing, reveal, river run, neighbourhood, landmark orbit, skyline, aerial
      eye: P([[170, 120, 190], [92, 34, 118], [24, 9, 84], [16.5, 6.5, 40], [15, 9, 6], [-8, 15, 34], [-36, 12, 26], [-40, 20, -20], [-14, 30, -40], [22, 26, -18], [36, 22, 22], [70, 28, 60], [120, 66, -10], [80, 120, -150], [-60, 140, -170], [-180, 130, 60], [-40, 150, 220]]),
      look: P([[0, 0, 0], [0, 8, 10], [14, 4, 30], [10, 3, -10], [-5, 10, 0], [-5, 12, 0], [-14, 6, 4], [-10, 10, 2], [-4, 14, 4], [-5, 12, 0], [-6, 10, 0], [0, 8, 0], [0, 6, 0], [0, 4, 0], [0, 2, 0], [0, 2, 0], [0, 0, 0]]),
    };
  }, []);

  useFrame((st, dt) => {
    const c = ref.current; if (!c) return; dt = Math.min(dt, 0.05);
    const s = useApp.getState(), pc = camera as THREE.PerspectiveCamera, fr = scrollDriven ? scrollDriven() : framing;
    if (fr) { // slide the picture without turning the camera
      const w = size.width, h = size.height; pc.setViewOffset(w, h, -(fr.x ?? 0) * w, -(fr.y ?? 0) * h, w, h);
      if (scrollDriven && !custom) { const a = Math.atan2(DIR.x, DIR.z) + (fr.spin ?? 0), pol = Math.acos(DIR.y) + (fr.tilt ?? 0); void c.rotateTo(a, pol, false); void c.dollyTo(dist / (fr.zoom ?? 1), false); }
    } else if (pc.view?.enabled) pc.clearViewOffset();

    const lens = mode === 'walk' ? 62 : mode === 'street' ? 52 : mode === 'flyover' ? 40 : 30; if (Math.abs(pc.fov - lens) > 0.05) { pc.fov += (lens - pc.fov) * (still ? 1 : 1 - Math.exp(-5 * dt)); pc.updateProjectionMatrix(); }

    if (mode === 'flyover') {
      if (!still) t0.current += dt / 58; const t = t0.current % 1; flight.eye.getPoint(t, paths.p); flight.look.getPoint(t, paths.q);
      const main = mainCity()?.city.data; if (main) { const [u, v] = toPlan(paths.p.x, paths.p.z, main.warp); if (u > 0 && u < U && v > 0 && v < V) for (const pl of main.plots) if (pl.state === 'built' && Math.abs(pl.x - paths.p.x) < 3.6 && Math.abs(pl.z - paths.p.z) < 3.6) paths.p.y = Math.max(paths.p.y, pl.top + 2.5); }
      const k = 1 - Math.exp(-2.2 * dt); if (t0.current < 0.002 && still) { camera.position.copy(paths.p); paths.at.copy(paths.q); } camera.position.lerp(paths.p, k); paths.at.lerp(paths.q, k); camera.lookAt(paths.at);
    } else if (mode === 'walk') {
      const w = walk.current, k = keys.current, main = mainCity()?.city.data; if (!main) return;
      const f = (k.has('w') || k.has('arrowup') ? 1 : 0) - (k.has('s') || k.has('arrowdown') ? 1 : 0), sd = (k.has('d') ? 1 : 0) - (k.has('a') ? 1 : 0), sp = (k.has('shift') ? 9 : 4.6) * dt; if (k.has('arrowleft')) w.yaw += 1.6 * dt; if (k.has('arrowright')) w.yaw -= 1.6 * dt;
      const nx = w.x + (-Math.sin(w.yaw) * f + Math.cos(w.yaw) * sd) * sp, nz = w.z + (-Math.cos(w.yaw) * f - Math.sin(w.yaw) * sd) * sp;
      const ok = (x: number, z: number) => { const [u, v] = toPlan(x, z, main.warp); if (u < 1 || v < 1 || u > U - 1 || v > V - 1) return false; if (u > RIVER.a - 0.2 && u < RIVER.b + 0.2 && zoneAt(RIVER.bankA - 1, v, 9) !== 'road' && zoneAt(RIVER.bankA - 1, v, 9) !== 'walk') return false; return !main.plots.some((p) => p.state === 'built' && Math.hypot(p.x - x, p.z - z) < 2.35); };
      if (ok(nx, nz)) { w.x = nx; w.z = nz; } else if (ok(nx, w.z)) w.x = nx; else if (ok(w.x, nz)) w.z = nz;
      const [u, v] = toPlan(w.x, w.z, main.warp), gy = deckHeight(u, v, main.warp) + 1.45; w.y += (gy - w.y) * (1 - Math.exp(-10 * dt));
      const bob = f || sd ? Math.sin(st.clock.elapsedTime * 9) * 0.035 : 0; camera.position.set(w.x, w.y + bob, w.z); camera.rotation.set(w.pitch, w.yaw, 0, 'YXZ');
    } else if (mode === 'tour') {
      t0.current += dt; const main = mainCity()?.city.data; if (!main) return;
      const stops = [...main.landmarks.filter((l) => !['legacy', 'elevator'].includes(l.id)).map((l) => ({ x: l.x, y: l.y, z: l.z, r: Math.max(5, l.height * 0.6) })), ...main.plots.filter((p) => p.state === 'built').sort((a, b) => b.count - a.count).slice(0, 5).map((p) => ({ x: p.x, y: p.y, z: p.z, r: Math.max(3, p.height * 0.6) }))];
      const i = Math.floor(t0.current / 6.5) % stops.length; if (i !== stop.current && stops.length) { stop.current = i; const q = stops[i], a = i * 1.9, r = q.r * 3.3 + 5; void c.setLookAt(q.x + Math.sin(a) * r, q.y + r * 0.42, q.z + Math.cos(a) * r, q.x, q.y + q.r * 0.6, q.z, !still); } else if (!still) c.azimuthAngle += dt * 0.06;
    } else if (!scrollDriven && mode === 'orbit' && autoRotate && !still) { idle.current -= dt; if (idle.current < 0 && s.selected === null) c.azimuthAngle += dt * (s.playing ? 0.075 : 0.035); }
    void live;
  });

  return <CameraControls ref={ref} makeDefault smoothTime={0.55} draggingSmoothTime={0.14} minDistance={9} maxDistance={dist * 1.7} truckSpeed={1.4} onStart={() => { idle.current = 6; }}
    boundaryEnclosesCamera={false} mouseButtons={{ left: CameraControlsImpl.ACTION.ROTATE, right: CameraControlsImpl.ACTION.TRUCK, middle: CameraControlsImpl.ACTION.DOLLY, wheel: scrollDriven || !interactive ? CameraControlsImpl.ACTION.NONE : CameraControlsImpl.ACTION.DOLLY }}
    touches={{ one: interactive ? CameraControlsImpl.ACTION.TOUCH_ROTATE : CameraControlsImpl.ACTION.NONE, two: interactive ? CameraControlsImpl.ACTION.TOUCH_DOLLY_TRUCK : CameraControlsImpl.ACTION.NONE, three: CameraControlsImpl.ACTION.NONE }} />;
}
