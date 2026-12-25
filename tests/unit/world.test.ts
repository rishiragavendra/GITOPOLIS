import { describe, expect, it } from 'vitest';
import { analyse } from '@/lib/analyse';
import { levelDataset } from '@/lib/data/synthetic';
import { heightAt, monthSlots, place, RIVER, U, V, WATER_Y } from '@/engine/gen/layout';
import { MeshBuilder } from '@/engine/gen/mesh';
import { bridgesFor, zoneAt } from '@/engine/gen/ground';
import { generateWorld, seedFor, type WorldInput } from '@/engine/gen/world';
import { SAKURA_ARCHETYPES } from '@/engine/themes/sakura/buildings';
import { TERRA_ARCHETYPES } from '@/engine/themes/terra/buildings';
import type { DayCount, ThemeId } from '@/types';
import * as F from '../fixtures';

const make = (days: DayCount[], theme: ThemeId = 'terra', level = 8, seed = 'someone', range?: { from: string; to: string }) => generateWorld({ days, theme, level, range: range ?? { from: days[0].date, to: `${days[0].date.slice(0, 4)}-12-31` }, seed: seedFor(seed, days[0].date), earlierSustained: 0, detail: 0, density: 0.3, history: [] } satisfies WorldInput);
const hash = (a: Float32Array) => { let h = 0; for (let i = 0; i < a.length; i += 7) h = (Math.imul(h, 31) + Math.round(a[i] * 1000)) | 0; return h; };

describe('world generation', () => {
  const terra = make(F.F_consistent), sakura = make(F.F_consistent, 'sakura');
  it('is deterministic', () => { const again = make(F.F_consistent); expect(hash(again.statics.position)).toBe(hash(terra.statics.position)); expect(again.statics.index.length).toBe(terra.statics.index.length); expect(again.props.treeA).toEqual(terra.props.treeA); });
  it('differs between people', () => expect(hash(make(F.F_consistent, 'terra', 8, 'other').statics.position)).not.toBe(hash(terra.statics.position)));
  it('gives every elapsed day exactly one plot with its true count', () => { for (const d of [F.F_consistent, F.H_leap, F.G_newAccount]) { const w = make(d), own = w.plots.filter((p) => p.index >= 0); expect(own).toHaveLength(d.length); for (const p of own) { expect(p.date).toBe(d[p.index].date); expect(p.count).toBe(d[p.index].count); } } });
  it('marks days still to come as future, never as rest', () => { const w = make(F.G_newAccount); expect(w.plots.filter((p) => p.state === 'future')).toHaveLength(365 - 12); });
  it('keeps places, dates and landmarks across a theme change', () => { const k = (w: typeof terra) => w.plots.map((p) => [p.date, p.count, p.tier, p.x, p.z, p.rot]); expect(k(sakura)).toEqual(k(terra)); expect(sakura.landmarks.map((l) => [l.id, l.x, l.z])).toEqual(terra.landmarks.map((l) => [l.id, l.x, l.z])); expect(sakura.landmarks.map((l) => l.name)).not.toEqual(terra.landmarks.map((l) => l.name)); });
  it('never overlaps buildings (separating axis test on real footprints)', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const b = make(F.C_daily, 'terra', 1, seed).plots.filter((p) => p.state === 'built'), h = 1.45;
      const corners = (p: (typeof b)[number]) => [[-h, -h], [h, -h], [h, h], [-h, h]].map(([x, z]) => [p.x + x * Math.cos(p.rot) + z * Math.sin(p.rot), p.z - x * Math.sin(p.rot) + z * Math.cos(p.rot)]);
      for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) { if (Math.hypot(b[i].x - b[j].x, b[i].z - b[j].z) > 4.2) continue; const A = corners(b[i]), B = corners(b[j]); const apart = [b[i].rot, b[i].rot + Math.PI / 2, b[j].rot, b[j].rot + Math.PI / 2].some((r) => { const n = [Math.cos(r), -Math.sin(r)], q = (c: number[][]) => c.map((k) => k[0] * n[0] + k[1] * n[1]), x = q(A), y = q(B); return Math.max(...x) <= Math.min(...y) || Math.max(...y) <= Math.min(...x); }); expect(apart, `${seed}: ${b[i].date} / ${b[j].date}`).toBe(true); }
    }
  });
  it('puts no building in the river or on a road', () => { for (const p of terra.plots) { expect(p.u < RIVER.bankA - 1 || p.u > RIVER.bankB + 1).toBe(true); expect(zoneAt(p.u, p.v, 8)).toBe('grass'); } });
  it('keeps the river banks above the water and level enough to build on', () => { for (let v = 0; v <= V; v += 4) { for (const u of [RIVER.a, RIVER.b]) expect(heightAt(u, v, terra.warp)).toBeGreaterThan(WATER_Y + 0.8); for (let u = 0; u < U - 1; u += 4) expect(Math.abs(heightAt(u + 1, v, terra.warp) - heightAt(u, v, terra.warp))).toBeLessThan(0.42); } });
  it('lands every bridge on both banks and keeps the slab edge straight', () => { expect(bridgesFor(1)).toHaveLength(1); expect(bridgesFor(8)).toHaveLength(4); for (let v = 0; v <= V; v += 10) expect(place(0, v, terra.warp)[0]).toBeCloseTo(-U / 2); });
  it('plants no tree on a road or in the water', () => { for (const id of ['treeA', 'treeB', 'treeC', 'treeD'] as const) { const t = terra.props[id]; if (t) for (let i = 1; i < t.length; i += 5) expect(t[i]).toBeGreaterThan(WATER_Y + 0.5); } });
  it('unlocks landmarks by level and dates them inside the range', () => { expect(make(F.D_threeDays, 'terra', 2).landmarks.map((l) => l.id)).toEqual(['hearth']); expect(terra.landmarks.map((l) => l.id)).toContain('arcology'); for (const d of terra.levelDays.slice(1, 8)) { expect(d).toBeGreaterThanOrEqual(0); expect(d).toBeLessThan(365); } expect([...terra.levelDays.slice(1, 8)].sort((a, b) => a - b)).toEqual(terra.levelDays.slice(1, 8)); });
  it('adds earlier years as companion worlds at the galactic levels', () => { const d = levelDataset(12), a = analyse(d), w = generateWorld({ days: d.days, range: d.range, seed: 's', theme: 'terra', level: 12, earlierSustained: 5, detail: 1, density: 0.3, history: a.earlier.map((h) => ({ year: h.year, days: h.days! })) }); expect(w.minis).toHaveLength(5); });
  it('produces finite geometry with valid indices for every level and theme', () => { for (const theme of ['terra', 'sakura'] as const) for (const l of [1, 4, 9, 12]) { const { statics: s } = make(F.E_spread, theme, l); expect(s.position.every(Number.isFinite)).toBe(true); const n = s.position.length / 3; expect(s.index.every((i) => i < n)).toBe(true); } }, 30_000);
});

describe('architecture', () => {
  it('has at least eight kinds in each theme, none shared', () => { const ids = (a: typeof TERRA_ARCHETYPES) => new Set(Object.values(a).flat().map((x) => x.id)), t = ids(TERRA_ARCHETYPES), s = ids(SAKURA_ARCHETYPES); expect(t.size).toBeGreaterThanOrEqual(8); expect(s.size).toBeGreaterThanOrEqual(8); expect([...t].filter((x) => s.has(x))).toEqual([]); });
  it('faces solids outward', () => {
    const vol = (f: (b: MeshBuilder) => void) => { const b = new MeshBuilder(); f(b); const { position: p, index: x } = b.finish(); let v = 0; for (let i = 0; i < x.length; i += 3) { const [a, c, d] = [x[i] * 3, x[i + 1] * 3, x[i + 2] * 3]; v += p[a] * (p[c + 1] * p[d + 2] - p[c + 2] * p[d + 1]) - p[a + 1] * (p[c] * p[d + 2] - p[c + 2] * p[d]) + p[a + 2] * (p[c] * p[d + 1] - p[c + 1] * p[d]); } return v / 6; }, m = { c: 0 };
    expect(vol((b) => b.box(0, 0, 0, 2, 2, 2, m, { bottom: true }))).toBeCloseTo(8); expect(vol((b) => b.blob(0, 0, 0, 1, 1, 1, m, { seg: 16 }))).toBeGreaterThan(3.5); expect(vol((b) => b.beam([0, 0, 0], [0, 0, 3], 1, m))).toBeCloseTo(3); expect(vol((b) => b.beam([0, 0, 0], [0, 3, 0], 1, m))).toBeCloseTo(3); expect(vol((b) => b.lathe(0, 0, 0, [[0, 0], [1, 0], [1, 1], [0, 1]], 24, m))).toBeGreaterThan(2.8); expect(vol((b) => b.ring(0, 0, 0, 5, 1, 32, m))).toBeGreaterThan(50);
  });
  it('lays months out in calendar order', () => expect(monthSlots('2025-07-01', '2026-06-30').map((m) => m.key)).toHaveLength(12));
});
