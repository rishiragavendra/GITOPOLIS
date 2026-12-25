import { describe, expect, it } from 'vitest';
import { classify, LEVELS } from '@/lib/scoring/levels';
import { computeScore, computeStats, WEIGHTS } from '@/lib/scoring/score';
import { buildingHeight, TIERS, tierOf } from '@/lib/scoring/tiers';
import { levelDataset } from '@/lib/data/synthetic';
import { analyse } from '@/lib/analyse';
import * as F from '../fixtures';

const level = (d: typeof F.A_empty, earlier = 0) => classify(computeScore(d), earlier).level;
const metric = (d: typeof F.A_empty, id: string) => computeScore(d).metrics.find((m) => m.id === id)!.value;

describe('the rule that matters: consistency beats bursts', () => {
  const a = computeScore(F.developerA), b = computeScore(F.developerB);
  it('compares the same thousand contributions', () => { expect(a.stats.total).toBe(1000); expect(b.stats.total).toBe(1000); expect(a.stats.activeDays).toBe(3); expect(b.stats.activeDays).toBe(200); });
  it('gives B a far higher score and a more advanced civilization', () => { expect(b.total - a.total).toBeGreaterThan(50); expect(level(F.developerB) - level(F.developerA)).toBeGreaterThanOrEqual(4); expect(classify(a).def.type).toBe(0); expect(classify(b).def.type).toBe(1); });
  it('still gives A the taller single buildings', () => { expect(buildingHeight(a.stats.best!.count)).toBeGreaterThan(buildingHeight(b.stats.best!.count) * 2); });
});

describe('scoring', () => {
  it('weights add up to one', () => expect(Object.values(WEIGHTS).reduce((x, y) => x + y, 0)).toBeCloseTo(1));
  it('keeps every metric between 0 and 100 for every fixture', () => { for (const d of [F.A_empty, F.B_single, F.C_daily, F.D_threeDays, F.E_spread, F.F_consistent, F.G_newAccount, F.H_leap, F.I_extreme, F.weekdays]) { const s = computeScore(d); expect(s.total).toBeGreaterThanOrEqual(0); expect(s.total).toBeLessThanOrEqual(100); for (const m of s.metrics) { expect(m.value).toBeGreaterThanOrEqual(0); expect(m.value).toBeLessThanOrEqual(100); } } });
  it('scores an empty calendar as zero, level 1', () => { expect(computeScore(F.A_empty).total).toBe(0); expect(level(F.A_empty)).toBe(1); expect(computeScore([]).total).toBe(0); });
  it('does not lift one contribution past level 1', () => expect(level(F.B_single)).toBe(1));
  it('rewards one contribution a day over a hundred in three days', () => expect(computeScore(F.C_daily).total).toBeGreaterThan(computeScore(F.D_threeDays).total + 50));
  it('never asks for weekends', () => { expect(metric(F.weekdays, 'coverage')).toBeGreaterThan(99); expect(metric(F.weekdays, 'weekly')).toBe(100); expect(level(F.weekdays)).toBeGreaterThanOrEqual(8); expect(computeStats(F.weekdays).longestStreak).toBe(5); expect(computeStats(F.weekdays).longestRhythm).toBeGreaterThan(200); });
  it('caps extreme counts', () => { const s = computeScore(F.I_extreme); expect(s.metrics.find((m) => m.id === 'volume')!.points).toBeLessThanOrEqual(10); });
  it('marks a new account provisional and keeps it modest', () => { const s = computeScore(F.G_newAccount); expect(s.provisional).toBe(true); expect(classify(s).level).toBeLessThanOrEqual(3); });
  it('rewards coming back after a break', () => { const d = F.A_empty.map((x, i) => ({ ...x, count: i < 30 || (i > 90 && i < 130) ? 2 : 0 })); expect(computeScore(d).resilienceBonus).toBeGreaterThan(0); });
  it('does not end a current streak on an unfinished last day', () => { const d = F.G_newAccount.map((x, i, a) => ({ ...x, count: i === a.length - 1 ? 0 : 1 })); expect(computeStats(d).currentStreak).toBe(11); });
});

describe('levels', () => {
  it('needs history for Type II and III, whatever the volume', () => { expect(level(F.F_consistent)).toBe(8); expect(level(F.F_consistent, 1)).toBe(10); expect(level(F.F_consistent, 2)).toBe(11); expect(level(F.F_consistent, 4)).toBe(12); expect(level(F.I_extreme)).toBeLessThanOrEqual(8); });
  it('does not let years of history carry an idle year', () => expect(level(F.D_threeDays, 10)).toBeLessThan(5));
  it('has twelve ordered levels', () => expect(LEVELS.map((l) => l.level)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]));
  it.each(LEVELS.map((l) => l.level))('preview data for level %i lands on that level', (l) => expect(analyse(levelDataset(l)).civ.level).toBe(l));
});

describe('building tiers', () => {
  it('covers every count exactly once', () => { for (let c = 0; c < 400; c++) expect(TIERS.filter((t) => c >= t.min && c <= t.max)).toHaveLength(1); expect([0, 1, 3, 4, 7, 8, 15, 16, 25, 26, 50, 51, 100, 101, 1e9].map((c) => tierOf(c).tier)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7]); });
  it('grows, then stops', () => { for (let c = 1; c < 250; c++) expect(buildingHeight(c + 1)).toBeGreaterThan(buildingHeight(c)); expect(buildingHeight(1e9)).toBe(buildingHeight(250)); expect(buildingHeight(1e9)).toBeLessThan(32); });
});
