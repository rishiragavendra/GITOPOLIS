import type { DayCount } from '@/types';
import { addDays, daysInMonth, weekday } from '@/lib/calendar/dates';
import { buildingHeight, tierOf } from '@/lib/scoring/tiers';
import { hashString, Rng } from '@/lib/random';
import { smooth } from './mesh';

/**
 * The city is planned in flat "plan space" (u across, v deep) and then bent by
 * one smooth warp, so streets curve while every plot keeps its neighbours.
 *
 *   u: | A 28 | road | B 28 | promenade, river, promenade | C 28 |
 *   v: four rows of months, a civic belt across the middle
 */
export const GENERATOR_VERSION = 1;
export const U = 115;
export const V = 138;
export const COLS = [5, 38, 82];
export const ROWS = [5, 34, 80, 109];
export const DISTRICT = { w: 28, d: 24 };
export const PITCH = { u: 4, v: 3.7, path: 0.9 };
export const RIVER = { a: 69, b: 79, bankA: 66, bankB: 82, mid: 74 };
export const WATER_Y = -1.25;
export const BED_Y = -3.4;
export const SLAB_Y = -9;
export const ROAD_V = [33, 38] as const; // the one street that runs front to back
export const ROADS_U: { from: number; to: number }[] = [{ from: 29, to: 34 }, { from: 58, to: 62 }, { from: 76, to: 80 }, { from: 104, to: 109 }];
export const CIVIC = { from: 62, to: 76 };
export const RAIL = { inset: 2.4, y: 3.4 };

export interface Warp { a: number; b: number; p: number; q: number; h: number }
export function warpFor(seed: string): Warp {
  const r = new Rng(`warp:${seed}`);
  return { a: r.range(4.2, 5.4) * (r.chance(0.5) ? 1 : -1), b: r.range(2.6, 3.6) * (r.chance(0.5) ? 1 : -1), p: r.range(0, 6.28), q: r.range(0, 6.28), h: r.range(0, 100) };
}

export function heightAt(u: number, v: number, w: Warp) {
  const k = smooth(9, 34, Math.abs(u - RIVER.mid));
  const back = smooth(1.05, 0, v / V);
  const n = Math.sin(u * 0.085 + w.h) * Math.cos(v * 0.07 - w.h * 1.3) + 0.5 * Math.sin(u * 0.05 - v * 0.06 + w.h * 2.1);
  return k * ((u < RIVER.mid ? 1.4 + 3.4 * back : 0.7 + 2.1 * back) + 0.75 * n);
}

export function place(u: number, v: number, w: Warp): [number, number] {
  const env = Math.sin((Math.PI * Math.min(U, Math.max(0, u))) / U) * Math.sin((Math.PI * Math.min(V, Math.max(0, v))) / V);
  return [u - U / 2 + w.a * env * Math.sin((v / V) * 6.9 + w.p), v - V / 2 + w.b * env * Math.sin((u / U) * 6.3 + w.q)];
}
/** Turns a plan point into world space, with the local rotation of the warp. */
export function site(u: number, v: number, w: Warp) {
  const [x, z] = place(u, v, w), e = 0.5;
  const [x1, z1] = place(u + e, v, w), [x2, z2] = place(u, v + e, w);
  return { x, z, y: heightAt(u, v, w), rot: Math.atan2(-(z1 - z) + (x2 - x), x1 - x + (z2 - z)) };
}

export type PlotState = 'built' | 'rest' | 'future' | 'blank';
export interface Plot {
  index: number; // day index inside the range, -1 for blank calendar cells
  date: string | null;
  count: number;
  tier: number;
  state: PlotState;
  slot: number; // district 0–11
  week: number; // row inside the district
  u: number; v: number;
  x: number; y: number; z: number; rot: number;
  size: number; // footprint edge
  height: number;
  seed: number;
}
export interface District { slot: number; key: string; month: number; year: number; u: number; v: number; x: number; y: number; z: number; active: number; total: number }

export function monthSlots(from: string, to: string) {
  const out: { key: string; year: number; month: number }[] = [];
  let y = +from.slice(0, 4), m = +from.slice(5, 7) - 1;
  const ey = +to.slice(0, 4), em = +to.slice(5, 7) - 1;
  while ((y < ey || (y === ey && m <= em)) && out.length < 12) { out.push({ key: `${y}-${String(m + 1).padStart(2, '0')}`, year: y, month: m }); if (++m > 11) { m = 0; y++; } }
  return out;
}

/** One plot for each date of the range, plus the empty corners of each month's calendar. */
export function buildPlots(days: DayCount[], range: { from: string; to: string }, seed: string): { plots: Plot[]; districts: District[]; warp: Warp } {
  const warp = warpFor(seed);
  const index = new Map(days.map((d, i) => [d.date, i]));
  const plots: Plot[] = [];
  const districts: District[] = [];
  // A range that starts mid-year keeps its months in their usual places when it is part of one calendar year.
  const months = monthSlots(range.from, range.to);
  const sameYear = range.from.slice(0, 4) === range.to.slice(0, 4);
  const used = new Map(months.map((m, i) => [sameYear ? m.month : i, m]));
  for (let slot = 0; slot < 12; slot++) {
    const m = used.get(slot) ?? null;
    const u0 = COLS[slot % 3], v0 = ROWS[Math.floor(slot / 3)];
    const first = m ? `${m.key}-01` : null;
    const lead = first ? weekday(first) : 0, len = m ? daysInMonth(m.year, m.month) : 0;
    const c = site(u0 + DISTRICT.w / 2, v0 + DISTRICT.d / 2, warp);
    const d: District = { slot, key: m?.key ?? '', month: m?.month ?? slot, year: m?.year ?? +range.from.slice(0, 4), u: u0, v: v0, x: c.x, y: c.y, z: c.z, active: 0, total: 0 };
    for (let r = 0; r < 6; r++) for (let wd = 0; wd < 7; wd++) {
      const dom = r * 7 + wd - lead;
      const date = first && dom >= 0 && dom < len ? addDays(first, dom) : null;
      const inside = date !== null && date >= range.from && date <= range.to;
      const i = inside ? index.get(date) : undefined;
      const count = i !== undefined ? days[i].count : 0;
      const ps = hashString(`${seed}|${date ?? `${slot}.${r}.${wd}`}`);
      const rng = new Rng(ps);
      const tier = tierOf(count).tier;
      const u = u0 + (wd + 0.5) * PITCH.u + rng.range(-0.18, 0.18);
      const v = v0 + (r + 0.5) * PITCH.v + Math.floor(r / 2) * PITCH.path + rng.range(-0.12, 0.12);
      const s = site(u, v, warp);
      const turn = [0, 0, Math.PI / 2, Math.PI / 2, Math.PI, -Math.PI / 2][rng.int(0, 5)];
      plots.push({
        index: i ?? -1, date: inside ? date : null, count, tier, slot, week: r, u, v, x: s.x, y: s.y, z: s.z, rot: s.rot + turn,
        state: i === undefined ? (inside ? 'future' : 'blank') : count > 0 ? 'built' : 'rest',
        size: 2.9, height: buildingHeight(count), seed: ps,
      });
      if (count > 0) { d.active++; d.total += count; }
    }
    districts.push(d);
  }
  return { plots, districts, warp };
}
