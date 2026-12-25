'use client';
import { useFrame, useThree } from '@react-three/fiber';
import gsap from 'gsap';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { Analysis } from '@/lib/analyse';
import { useApp } from '@/stores/app';
import type { Dataset } from '@/types';
import { seedFor, type WorldInput } from '../gen/world';
import { gust, sky } from './Atmosphere';
import { City } from './city';
import { requestWorld } from './generate';
import { applySeason } from './materials';
import type { Preset } from './quality';

export interface CitySpec { id: string; data: Dataset; analysis: Analysis }
/** What the camera, the picker and the panels can see. Not React state: it changes every frame. */
export const live: { cities: Map<string, { city: City; offset: number }>; playhead: number; loading: number } = { cities: new Map(), playhead: 0, loading: 0 };
/** Two cities sit side by side as the default camera sees them, not along the x axis. */
export const SIDE = [0.757, -0.653] as const;
export const SECONDS_PER_YEAR = 30;
export const mainCity = () => live.cities.values().next().value ?? null;

export function CityLayer({ spec, offset = 0, preset, reveal, still, onPhase }: { spec: CitySpec; offset?: number; preset: Preset; reveal: boolean; still: boolean; onPhase?: (p: 'generating' | 'building' | 'ready', ms?: number) => void }) {
  const theme = useApp((s) => s.theme), density = useApp((s) => s.density);
  const { scene, invalidate } = useThree();
  const current = useRef<City | null>(null), first = useRef(true), phase = useRef(onPhase);
  useEffect(() => { phase.current = onPhase; });
  const { data, analysis } = spec, seed = seedFor(data.profile.login, data.range.from), level = analysis.civ.level;

  useEffect(() => {
    let dead = false; const old = current.current, isFirst = first.current;
    const input: WorldInput = {
      days: data.days, range: { from: data.range.from, to: data.range.to }, seed, theme, level, earlierSustained: analysis.earlier.filter((h) => h.sustained).length, detail: preset.detail, density: preset.density * density,
      history: level >= 11 ? analysis.earlier.filter((h) => h.days && h.total > 0).map((h) => ({ year: h.year, days: h.days! })) : [],
    };
    phase.current?.('generating');
    // Leave: the old city folds away while particles sweep across. Only one full city is kept on the GPU.
    const themeSwap = !!old && old.theme !== theme;
    const leave = old && themeSwap && !still ? new Promise<void>((ok) => { gsap.to(gust, { v: 1, duration: 0.7, yoyo: true, repeat: 1, repeatDelay: 0.6 }); gsap.to(old.u.uMorph, { value: 0, duration: 1.05, ease: 'power2.in', onComplete: () => ok() }); }) : Promise.resolve();
    live.loading++;
    Promise.all([requestWorld(input), leave]).then(([world]) => {
      if (dead) return;
      const c = new City(world, theme, { shadows: preset.shadow > 0, detail: preset.detail, traffic: preset.traffic });
      c.group.position.set(offset * SIDE[0], 0, offset * SIDE[1]); scene.add(c.group);
      if (old) old.dispose();
      current.current = c; live.cities.set(spec.id, { city: c, offset }); first.current = false;
      phase.current?.('building', world.ms);
      const done = () => { phase.current?.('ready', world.ms); };
      if (still || (!isFirst && !themeSwap) || (isFirst && !reveal)) { c.u.uMorph.value = 1; done(); }
      else if (themeSwap) { c.u.uMorph.value = 0; gsap.to(c.u.uMorph, { value: 1, duration: 1.9, ease: 'power2.out', onComplete: done }); }
      else { c.u.uMorph.value = 0; c.u.uDay.value = -1; const n = data.days.length + 3; gsap.to(c.u.uMorph, { value: 1, duration: 2.6, ease: 'power1.inOut' }); gsap.to(c.u.uDay, { value: n, duration: 5.4, delay: 0.7, ease: 'sine.inOut', onComplete: () => { c.u.uDay.value = 1e6; done(); } }); }
      invalidate();
    }).catch(() => { if (!dead) phase.current?.('ready'); }).finally(() => { live.loading--; });
    return () => { dead = true; };
  }, [data, analysis, seed, theme, level, density, preset, offset, scene, spec.id, reveal, still, invalidate]);

  useEffect(() => { const id = spec.id; return () => { const c = current.current; if (c) { gsap.killTweensOf(c.u.uMorph); gsap.killTweensOf(c.u.uDay); c.dispose(); } current.current = null; live.cities.delete(id); }; }, [spec.id]);

  const day = useRef<number | null>(null);
  useFrame((st, dt) => {
    const c = current.current; if (!c) return;
    const s = useApp.getState(); dt = Math.min(dt, 0.05);
    if (offset <= 0 && s.playing && s.day !== null) { // the first city drives the shared playhead
      live.playhead += (dt * data.days.length * s.speed) / SECONDS_PER_YEAR;
      const end = data.days.length - 1;
      if (live.playhead >= end + 3) { live.playhead = end; s.set({ playing: false, day: null }); }
      else if (Math.floor(live.playhead) !== s.day) s.set({ day: Math.min(end, Math.floor(live.playhead)) });
    }
    if (s.day !== null) c.u.uDay.value = (s.playing ? live.playhead : s.day) + 2.6;
    else if (day.current !== null) c.u.uDay.value = 1e6;
    day.current = s.day;
    c.u.uSel.value = s.selected ?? -99; c.u.uNight.value = sky.night;
    applySeason(c.u, c.theme, s.season, s.weather);
    c.update(dt, st.clock.elapsedTime, !still);
  });
  return null;
}

const ray = new THREE.Raycaster(), box = new THREE.Box3(), hit = new THREE.Vector3();
/** Finds the day plot (or landmark) under a screen point by testing 366 small boxes, which is far cheaper than the mesh. */
export function pick(camera: THREE.Camera, x: number, y: number): { city: string; plot: number } | { city: string; landmark: string } | null {
  ray.setFromCamera(new THREE.Vector2(x, y), camera);
  let best: ReturnType<typeof pick> = null, d = Infinity;
  for (const [id, { city, offset }] of live.cities) {
    const ox = offset * SIDE[0], oz = offset * SIDE[1];
    for (const p of city.data.plots) { if (p.index < 0) continue; box.min.set(p.x + ox - 1.6, p.y - 0.4, p.z + oz - 1.6); box.max.set(p.x + ox + 1.6, Math.max(p.top, p.y + 0.5), p.z + oz + 1.6); if (ray.ray.intersectBox(box, hit)) { const q = hit.distanceTo(ray.ray.origin); if (q < d) { d = q; best = { city: id, plot: p.index }; } } }
    for (const l of city.data.landmarks) { if (l.id === 'legacy' || l.id === 'elevator') continue; const r = l.radius * 0.62; box.min.set(l.x + ox - r, l.y - 0.5, l.z + oz - r); box.max.set(l.x + ox + r, l.y + l.height, l.z + oz + r); if (ray.ray.intersectBox(box, hit)) { const q = hit.distanceTo(ray.ray.origin); if (q < d) { d = q; best = { city: id, landmark: l.id }; } } }
  }
  return best;
}
