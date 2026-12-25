import type { DayCount } from '@/types';
import { daysInMonth, diffDays, weekday } from '../calendar/dates';

export const SCORING_VERSION = 1;

export const WEIGHTS = {
  coverage: 0.25,
  weekly: 0.2,
  monthly: 0.15,
  distribution: 0.15,
  streak: 0.1,
  volume: 0.1,
  momentum: 0.05,
} as const;
export type MetricId = keyof typeof WEIGHTS;

/** Five active days out of seven earns full coverage, so weekends off never cost anything. */
export const COVERAGE_TARGET = 5 / 7;
export const VOLUME_TARGET = 1500;
export const PROVISIONAL_DAYS = 60;

export const METRICS: Record<MetricId, { label: string; how: string }> = {
  coverage: { label: 'Active days', how: 'Share of elapsed days with at least one contribution. Five days a week earns full marks.' },
  weekly: { label: 'Weekly rhythm', how: 'Average weekly credit: three or more active days fills a week, two earns two thirds, one earns a quarter.' },
  monthly: { label: 'Monthly stability', how: 'How many months reach about ten active days, blended with how many had at least four.' },
  distribution: { label: 'Even spread', how: 'How evenly contributions fall across weeks (one minus the Gini coefficient, scaled).' },
  streak: { label: 'Streaks', how: 'Longest and current runs, capped at 30 and 10 days. Weekends off do not break a run here.' },
  volume: { label: 'Volume', how: `Total contributions on a logarithmic scale, capped at ${VOLUME_TARGET.toLocaleString('en')} a year.` },
  momentum: { label: 'Recent momentum', how: 'Active days in the last four weeks compared with your own average.' },
};

export interface Stats {
  elapsed: number;
  total: number;
  activeDays: number;
  activeWeeks: number;
  activeMonths: number;
  longestStreak: number;
  longestStreakEnd: string | null;
  currentStreak: number;
  /** Runs that treat an idle Saturday or Sunday as neutral. */
  longestRhythm: number;
  currentRhythm: number;
  longestBreak: number;
  comebacks: number;
  best: DayCount | null;
  average: number;
  weekendShare: number;
}

export interface MetricScore {
  id: MetricId;
  value: number; // 0–100
  points: number; // weighted share of the final score
}

export interface Score {
  total: number; // 0–100
  metrics: MetricScore[];
  resilience: number; // 0–100, shown on its own
  resilienceBonus: number; // 0–3 points
  stats: Stats;
  provisional: boolean;
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

interface Bucket { days: number; active: number; total: number }

function bucketWeeks(days: DayCount[]): Bucket[] {
  const weeks: Bucket[] = [];
  days.forEach((d, i) => {
    if (i === 0 || weekday(d.date) === 0) weeks.push({ days: 0, active: 0, total: 0 });
    const w = weeks[weeks.length - 1];
    w.days++;
    w.total += d.count;
    if (d.count > 0) w.active++;
  });
  return weeks;
}

function bucketMonths(days: DayCount[]): (Bucket & { key: string; length: number })[] {
  const map = new Map<string, Bucket & { key: string; length: number }>();
  for (const d of days) {
    const key = d.date.slice(0, 7);
    let m = map.get(key);
    if (!m) map.set(key, (m = { key, days: 0, active: 0, total: 0, length: daysInMonth(+key.slice(0, 4), +key.slice(5, 7) - 1) }));
    m.days++;
    m.total += d.count;
    if (d.count > 0) m.active++;
  }
  return [...map.values()];
}

export function computeStats(days: DayCount[]): Stats {
  let total = 0, activeDays = 0, weekendActive = 0;
  let run = 0, longestStreak = 0, longestStreakEnd: string | null = null;
  let rhythm = 0, longestRhythm = 0;
  let gap = 0, longestBreak = 0, comebacks = 0, seen = false;
  let best: DayCount | null = null;

  days.forEach((d) => {
    const wd = weekday(d.date);
    const weekend = wd === 0 || wd === 6;
    if (d.count > 0) {
      total += d.count;
      activeDays++;
      if (weekend) weekendActive++;
      if (seen) {
        longestBreak = Math.max(longestBreak, gap);
        if (gap >= 14) comebacks++;
      }
      seen = true;
      gap = 0;
      run++;
      rhythm++;
      if (run > longestStreak) { longestStreak = run; longestStreakEnd = d.date; }
      longestRhythm = Math.max(longestRhythm, rhythm);
      if (!best || d.count > best.count) best = d;
    } else {
      gap++;
      run = 0;
      if (!weekend) rhythm = 0;
    }
  });

  // The final day may still be in progress, so an empty last day does not end a current streak.
  const tail = (forgiveWeekend: boolean) => {
    let n = 0;
    for (let i = days.length - 1; i >= 0; i--) {
      if (days[i].count > 0) n++;
      else if (i === days.length - 1) continue;
      else if (forgiveWeekend && [0, 6].includes(weekday(days[i].date))) continue;
      else break;
    }
    return n;
  };

  return {
    elapsed: days.length,
    total,
    activeDays,
    activeWeeks: bucketWeeks(days).filter((w) => w.active > 0).length,
    activeMonths: bucketMonths(days).filter((m) => m.active > 0).length,
    longestStreak,
    longestStreakEnd,
    currentStreak: tail(false),
    longestRhythm,
    currentRhythm: tail(true),
    longestBreak,
    comebacks,
    best,
    average: activeDays ? total / activeDays : 0,
    weekendShare: activeDays ? weekendActive / activeDays : 0,
  };
}

function gini(values: number[]) {
  const n = values.length;
  const sum = values.reduce((a, b) => a + b, 0);
  if (!n || !sum) return 1;
  const s = [...values].sort((a, b) => a - b);
  let acc = 0;
  s.forEach((v, i) => (acc += (2 * (i + 1) - n - 1) * v));
  return acc / (n * sum);
}

/** `days` must hold elapsed days only. Future dates never reach this function. */
export function computeScore(days: DayCount[]): Score {
  const stats = computeStats(days);
  const zero = (Object.keys(WEIGHTS) as MetricId[]).map((id) => ({ id, value: 0, points: 0 }));
  const provisional = stats.elapsed < PROVISIONAL_DAYS;
  if (!stats.activeDays) return { total: 0, metrics: zero, resilience: 0, resilienceBonus: 0, stats, provisional };

  const n = days.length;
  const coverage = clamp01(stats.activeDays / n / COVERAGE_TARGET);

  // Weeks with fewer than four elapsed days are ignored unless they are all we have.
  const allWeeks = bucketWeeks(days);
  const fullWeeks = allWeeks.filter((w) => w.days >= 4);
  const weeks = fullWeeks.length ? fullWeeks : allWeeks;
  const weekly = weeks.reduce((s, w) => s + (w.active >= 3 ? 1 : w.active === 2 ? 0.66 : w.active === 1 ? 0.25 : 0), 0) / weeks.length;

  const allMonths = bucketMonths(days);
  const longMonths = allMonths.filter((m) => m.days >= 10);
  const months = longMonths.length ? longMonths : allMonths;
  const filled = months.reduce((s, m) => s + clamp01(m.active / Math.max(1, 10 * (m.days / m.length))), 0) / months.length;
  const present = months.filter((m) => m.active >= Math.min(4, Math.ceil(m.days / 5))).length / months.length;
  // One good week in a new account is not yet proof of monthly stability.
  const monthly = (filled * 0.7 + present * 0.3) * clamp01(n / 28);

  const distribution = weeks.length < 4 ? weekly * 0.5 : clamp01((1 - gini(weeks.map((w) => w.total / w.days))) / 0.75);
  const streak = 0.75 * Math.sqrt(clamp01(stats.longestRhythm / 30)) + 0.25 * clamp01(stats.currentRhythm / 10);
  const target = VOLUME_TARGET * clamp01(Math.max(n, 30) / 365);
  const volume = clamp01(Math.log1p(stats.total) / Math.log1p(target));

  const recent = days.slice(-28);
  const recentRate = recent.filter((d) => d.count > 0).length / recent.length;
  const momentum = clamp01(recentRate / Math.max(stats.activeDays / n, 1 / 14)) * clamp01(stats.activeDays / 5);

  // Coming back after a break of two weeks or more, and staying for a while.
  let returned = 0;
  if (stats.comebacks) {
    let gap = 0;
    days.forEach((d, i) => {
      if (d.count > 0) {
        if (gap >= 14 && i > gap) returned = Math.max(returned, clamp01(days.slice(i, i + 21).filter((x) => x.count > 0).length / 8));
        gap = 0;
      } else gap++;
    });
  }

  const raw: Record<MetricId, number> = { coverage, weekly, monthly, distribution, streak, volume, momentum };
  const metrics = (Object.keys(WEIGHTS) as MetricId[]).map((id) => ({
    id,
    value: Math.round(raw[id] * 1000) / 10,
    points: Math.round(raw[id] * WEIGHTS[id] * 1000) / 10,
  }));
  const resilienceBonus = Math.round(returned * 30) / 10;
  const total = Math.min(100, (Object.keys(WEIGHTS) as MetricId[]).reduce((s, id) => s + raw[id] * WEIGHTS[id] * 100, 0) + resilienceBonus);
  return { total: Math.round(total * 10) / 10, metrics, resilience: Math.round(returned * 100), resilienceBonus, stats, provisional };
}

export const rangeLength = (from: string, to: string) => diffDays(from, to) + 1;
