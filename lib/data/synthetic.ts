import type { Dataset, DayCount, DataSource, YearSummary } from '@/types';
import { eachDay, todayIso, weekday } from '../calendar/dates';
import { Rng } from '../random';

/** Everything in this file is synthetic. It never reaches the app without a 'demo' or 'lab' label. */

export interface LabPattern {
  perDay: number; // contributions on an active day
  daysPerWeek: number; // 0–7
  weeks: number; // 0–53
  breakWeeks: number; // idle weeks in the middle
  burst: number; // 0 = even, 1 = everything in a few huge days
}

export function patternDays(p: LabPattern, from: string, to: string, seed = 'lab'): DayCount[] {
  const rng = new Rng(seed);
  const days = eachDay(from, to).map((date) => ({ date, count: 0 }));
  const lead = weekday(from);
  const breakStart = Math.floor((p.weeks - p.breakWeeks) / 2);
  const active: number[] = [];
  for (let w = 0; w < Math.min(53, p.weeks); w++) {
    if (p.breakWeeks && w >= breakStart && w < breakStart + p.breakWeeks) continue;
    // Weekdays first, then the weekend, with a little seeded shuffling inside the week.
    const order = rng.shuffle([1, 2, 3, 4, 5]).concat(rng.shuffle([6, 0]));
    for (const wd of order.slice(0, p.daysPerWeek)) {
      const i = w * 7 - lead + wd;
      if (i >= 0 && i < days.length) active.push(i);
    }
  }
  active.sort((a, b) => a - b);
  const total = Math.round(active.length * p.perDay);
  if (!total) return days;
  if (p.burst > 0.98) {
    const n = Math.min(3, active.length);
    for (let k = 0; k < n; k++) days[active[Math.floor(((k + 0.5) / n) * active.length)]].count = Math.floor(total / n) + (k < total % n ? 1 : 0);
    return days;
  }
  // Heavier tails as burst rises.
  const weights = active.map(() => Math.pow(rng.next() + 0.25, 0.8 + p.burst * 9));
  const sum = weights.reduce((a, b) => a + b, 0);
  let left = total;
  active.forEach((i, k) => { const c = Math.min(left, Math.round((weights[k] / sum) * total)); days[i].count = c; left -= c; });
  for (let k = 0; left > 0; k++, left--) days[active[k % active.length]].count++;
  return days;
}

export function syntheticDataset(o: {
  source: Extract<DataSource, 'demo' | 'lab'>; login: string; name: string; days: DayCount[]; label: string;
  year?: number | null; history?: YearSummary[]; notes?: string[]; years?: number[]; to?: string;
}): Dataset {
  const total = o.days.reduce((s, d) => s + d.count, 0);
  const from = o.days[0]?.date ?? todayIso();
  return {
    source: o.source,
    profile: { login: o.login, name: o.name, avatarUrl: null, bio: null, url: '', createdAt: null, publicRepos: null, followers: null, following: null },
    range: { from, to: o.to ?? o.days[o.days.length - 1]?.date ?? from, label: o.label, year: o.year ?? null },
    days: o.days, total, breakdown: null, languages: [], years: o.years ?? (o.year ? [o.year] : []), history: o.history ?? [],
    fetchedAt: new Date().toISOString(), notes: o.notes ?? [],
  };
}

/** Patterns that land on each of the twelve levels. Used by the Observatory and the evolution preview. */
export const LEVEL_PATTERNS: { pattern: LabPattern; earlierYears: number }[] = [
  { pattern: { perDay: 2, daysPerWeek: 1, weeks: 2, breakWeeks: 0, burst: 0 }, earlierYears: 0 },
  { pattern: { perDay: 2, daysPerWeek: 1, weeks: 14, breakWeeks: 2, burst: 0.2 }, earlierYears: 0 },
  { pattern: { perDay: 3, daysPerWeek: 2, weeks: 22, breakWeeks: 6, burst: 0.2 }, earlierYears: 0 },
  { pattern: { perDay: 4, daysPerWeek: 2, weeks: 38, breakWeeks: 10, burst: 0.2 }, earlierYears: 0 },
  { pattern: { perDay: 5, daysPerWeek: 2, weeks: 46, breakWeeks: 8, burst: 0.2 }, earlierYears: 0 },
  { pattern: { perDay: 7, daysPerWeek: 2, weeks: 53, breakWeeks: 0, burst: 0.2 }, earlierYears: 0 },
  { pattern: { perDay: 8, daysPerWeek: 3, weeks: 53, breakWeeks: 14, burst: 0.2 }, earlierYears: 0 },
  { pattern: { perDay: 10, daysPerWeek: 4, weeks: 53, breakWeeks: 4, burst: 0.2 }, earlierYears: 0 },
  { pattern: { perDay: 12, daysPerWeek: 4, weeks: 53, breakWeeks: 6, burst: 0.25 }, earlierYears: 1 },
  { pattern: { perDay: 16, daysPerWeek: 5, weeks: 53, breakWeeks: 0, burst: 0.25 }, earlierYears: 1 },
  { pattern: { perDay: 20, daysPerWeek: 5, weeks: 53, breakWeeks: 0, burst: 0.3 }, earlierYears: 2 },
  { pattern: { perDay: 26, daysPerWeek: 6, weeks: 53, breakWeeks: 0, burst: 0.35 }, earlierYears: 5 },
];

export function earlierYears(n: number, year: number, seed: string): YearSummary[] {
  return Array.from({ length: n }, (_, i) => {
    const y = year - 1 - i;
    const days = patternDays({ perDay: 9 - Math.min(4, i), daysPerWeek: 5, weeks: 53, breakWeeks: i, burst: 0.2 }, `${y}-01-01`, `${y}-12-31`, `${seed}:${y}`);
    return { year: y, total: days.reduce((s, d) => s + d.count, 0), activeDays: days.filter((d) => d.count).length, score: 90 - i * 3, level: 8, sustained: true, days };
  });
}

/** The full previous calendar year, so a preview never depends on how far into the year we are. */
export function levelDataset(level: number, source: 'demo' | 'lab' = 'demo', now = new Date()): Dataset {
  const spec = LEVEL_PATTERNS[Math.min(12, Math.max(1, level)) - 1];
  const year = now.getUTCFullYear() - 1;
  const days = patternDays(spec.pattern, `${year}-01-01`, `${year}-12-31`, `level-${level}`);
  return syntheticDataset({
    source, login: `level-${level}`, name: `Level ${level} preview`, days, label: String(year), year,
    history: earlierYears(spec.earlierYears, year, `level-${level}`), notes: ['Synthetic preview data, not a real GitHub account.'],
  });
}

export function demoDataset(login = 'demo'): Dataset {
  const d = levelDataset(10);
  return { ...d, profile: { ...d.profile, login, name: 'Demonstration city' } };
}

/** The rule the whole game rests on: the same thousand contributions, twice. */
export function thousand(kind: 'burst' | 'steady', now = new Date()): Dataset {
  const y = now.getUTCFullYear() - 1, from = `${y}-01-01`, to = `${y}-12-31`;
  const days = kind === 'burst' ? eachDay(from, to).map((date) => ({ date, count: date === `${y}-03-14` ? 340 : date === `${y}-03-15` ? 380 : date === `${y}-08-09` ? 280 : 0 }))
    : patternDays({ perDay: 5, daysPerWeek: 4, weeks: 53, breakWeeks: 3, burst: 0.12 }, from, to, 'steady').map((d) => d);
  if (kind === 'steady') { let diff = 1000 - days.reduce((s, d) => s + d.count, 0); for (let i = 0; diff !== 0 && i < days.length * 20; i++) { const d = days[(i * 7) % days.length]; if (d.count > 1 || (d.count === 1 && diff > 0)) { d.count += Math.sign(diff); diff -= Math.sign(diff); } } }
  return syntheticDataset({ source: 'lab', login: kind, name: kind === 'burst' ? 'Three big days' : 'Steady weeks', days, label: String(y), year: y, notes: ['Synthetic comparison data, not a real GitHub account.'] });
}
