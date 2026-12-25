import type { Dataset } from '@/types';
import { MONTHS, weekday } from '../calendar/dates';
import type { Score } from './score';
import type { Civilization } from './levels';

export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  have: number;
  need: number;
  unlocked: boolean;
  unlockedOn: string | null;
  reward: { terra: string; sakura: string };
}

type Ctx = { data: Dataset; score: Score; civ: Civilization };
type Def = Omit<Achievement, 'have' | 'need' | 'unlocked' | 'unlockedOn'> & {
  measure: (c: Ctx) => { have: number; need: number; on?: string | null };
};

const nthActive = (c: Ctx, n: number) => c.data.days.filter((d) => d.count > 0)[n - 1]?.date ?? null;
const activeDays = (n: number) => (c: Ctx) => ({ have: c.score.stats.activeDays, need: n, on: nthActive(c, n) });
const level = (n: number) => (c: Ctx) => ({ have: c.civ.level, need: n });
const streakOn = (c: Ctx, n: number) => {
  let run = 0;
  for (const d of c.data.days) { run = d.count > 0 ? run + 1 : 0; if (run === n) return d.date; }
  return null;
};
const totalOn = (c: Ctx, n: number) => {
  let sum = 0;
  for (const d of c.data.days) { sum += d.count; if (sum >= n) return d.date; }
  return null;
};
const metric = (id: string, n: number) => (c: Ctx) => ({ have: Math.round(c.score.metrics.find((m) => m.id === id)!.value), need: n });
const weeksWith = (c: Ctx, min: number) => {
  const w = new Map<string, number>();
  let key = '';
  c.data.days.forEach((d, i) => { if (i === 0 || weekday(d.date) === 0) key = d.date; if (d.count > 0) w.set(key, (w.get(key) ?? 0) + 1); });
  return [...w.values()].filter((v) => v >= min).length;
};
const seasons = (c: Ctx) => new Set(c.data.days.filter((d) => d.count > 0).map((d) => Math.floor((+d.date.slice(5, 7) % 12) / 3))).size;
const pastSustained = (c: Ctx) => c.civ.sustainedYears;

const r = (terra: string, sakura: string) => ({ terra, sakura });

const DEFS: Def[] = [
  { id: 'first-contribution', name: 'First contribution', description: 'Contribute on one day.', icon: 'Sprout', reward: r('First sapling', 'First blossom'), measure: activeDays(1) },
  { id: 'first-foundation', name: 'First foundation', description: 'Raise a workshop or larger: 8 contributions in a day.', icon: 'Hammer', reward: r('Timber workshop', 'Merchant house'), measure: (c) => ({ have: c.score.stats.best?.count ?? 0, need: 8, on: c.data.days.find((d) => d.count >= 8)?.date }) },
  { id: 'first-neighbourhood', name: 'First neighbourhood', description: 'Be active on four days of one week.', icon: 'Fence', reward: r('Shared garden', 'Tea garden'), measure: (c) => ({ have: weeksWith(c, 4), need: 1 }) },
  { id: 'seven-day', name: 'Seven-day journey', description: 'Contribute seven days in a row.', icon: 'Footprints', reward: r('Wayfinder stones', 'Stepping stones'), measure: (c) => ({ have: c.score.stats.longestStreak, need: 7, on: streakOn(c, 7) }) },
  { id: 'thirty-days', name: 'Thirty active days', description: 'Be active on 30 days in one year.', icon: 'TreePine', reward: r('Pine grove', 'Bamboo grove'), measure: activeDays(30) },
  { id: 'fifty-days', name: 'Fifty active days', description: 'Be active on 50 days in one year.', icon: 'Trees', reward: r('Orchard', 'Plum orchard'), measure: activeDays(50) },
  { id: 'hundred-days', name: 'Hundred-day architect', description: 'Be active on 100 days in one year.', icon: 'Landmark', reward: r('Founders hall', 'Hall of a hundred steps'), measure: activeDays(100) },
  { id: 'consistent', name: 'Consistent builder', description: 'Fill 20 weeks with three or more active days.', icon: 'CalendarCheck', reward: r('Sundial', 'Water clock'), measure: (c) => ({ have: weeksWith(c, 3), need: 20 }) },
  { id: 'weekday', name: 'Weekends off', description: 'Hold a 15-day run while resting at weekends.', icon: 'Coffee', reward: r('Riverside café', 'Tea house'), measure: (c) => ({ have: c.score.stats.longestRhythm, need: 15 }) },
  { id: 'weekend', name: 'Weekend warrior', description: 'Contribute on 20 weekend days.', icon: 'Tent', reward: r('Campfire', 'Festival stalls'), measure: (c) => { const w = c.data.days.filter((d) => d.count > 0 && [0, 6].includes(weekday(d.date))); return { have: w.length, need: 20, on: w[19]?.date }; } },
  { id: 'monthly', name: 'Monthly architect', description: 'Be active in six different months.', icon: 'CalendarRange', reward: r('District banners', 'District lanterns'), measure: (c) => ({ have: c.score.stats.activeMonths, need: 6 }) },
  { id: 'seasons', name: 'Seasonal explorer', description: 'Contribute in all four seasons.', icon: 'Leaf', reward: r('Four-season garden', 'Four-season garden'), measure: (c) => ({ have: seasons(c), need: 4 }) },
  { id: 'year', name: 'Year of creation', description: 'Be active in every month of a year.', icon: 'Sun', reward: r('Year ring', 'Year bell'), measure: (c) => ({ have: c.score.stats.activeMonths, need: 12 }) },
  { id: 'renaissance', name: 'Renaissance', description: 'Return after a break of two weeks or more.', icon: 'Sunrise', reward: r('Dawn gate', 'Dawn torii'), measure: (c) => ({ have: c.score.stats.comebacks, need: 1 }) },
  { id: 'sustainable', name: 'Sustainable builder', description: 'Reach 70 for even spread.', icon: 'Wind', reward: r('Wind farm', 'Wind chimes'), measure: metric('distribution', 70) },
  { id: 'infrastructure', name: 'Infrastructure master', description: 'Reach 80 for weekly rhythm.', icon: 'TrainFront', reward: r('River line', 'Blossom line'), measure: metric('weekly', 80) },
  { id: 'metropolis', name: 'Metropolis founder', description: 'Reach level 5.', icon: 'Building2', reward: r('Founding tower', 'Founding pagoda'), measure: level(5) },
  { id: 'planetary', name: 'Planetary pioneer', description: 'Reach level 6.', icon: 'Globe', reward: r('Solar canopy', 'Solar pavilions'), measure: level(6) },
  { id: 'research', name: 'Research pioneer', description: 'Reach level 7.', icon: 'FlaskConical', reward: r('Research domes', 'Botanical laboratory'), measure: level(7) },
  { id: 'stellar', name: 'Stellar architect', description: 'Reach level 9.', icon: 'Rocket', reward: r('Floating gardens', 'Floating shrine'), measure: level(9) },
  { id: 'historian', name: 'Galactic historian', description: 'Reach level 11.', icon: 'Orbit', reward: r('Bridge of light', 'Bridge of lanterns'), measure: level(11) },
  { id: 'legacy', name: 'Multi-year legacy', description: 'Sustain two separate years.', icon: 'Layers', reward: r('Ancestral oak', 'Ancestral cherry'), measure: (c) => ({ have: pastSustained(c), need: 2 }) },
  { id: 'thousand', name: 'Thousand contributions', description: 'Reach 1,000 contributions in one year.', icon: 'Sparkles', reward: r('Thousand-leaf arch', 'Thousand cranes'), measure: (c) => ({ have: c.score.stats.total, need: 1000, on: totalOn(c, 1000) }) },
  { id: 'terra-guardian', name: 'Terra guardian', description: 'Leave the land room: be active on 60 days and keep 60 as gardens.', icon: 'Mountain', reward: r('Guardian stone', 'Guardian stone'), measure: (c) => ({ have: Math.min(c.score.stats.activeDays, c.score.stats.elapsed - c.score.stats.activeDays), need: 60 }) },
  { id: 'sakura-guardian', name: 'Sakura guardian', description: 'Be active on 15 days of spring, March to May.', icon: 'Flower2', reward: r('Spring meadow', 'Blossom sanctuary'), measure: (c) => { const s = c.data.days.filter((d) => d.count > 0 && ['03', '04', '05'].includes(d.date.slice(5, 7))); return { have: s.length, need: 15, on: s[14]?.date }; } },
];

export function computeAchievements(data: Dataset, score: Score, civ: Civilization): Achievement[] {
  return DEFS.map(({ measure, ...d }) => {
    const m = measure({ data, score, civ });
    const unlocked = m.have >= m.need;
    return { ...d, have: Math.min(m.have, m.need), need: m.need, unlocked, unlockedOn: unlocked ? (m.on ?? null) : null };
  });
}

/** Short, non-judgemental observations. */
export function insights(data: Dataset, score: Score): string[] {
  const s = score.stats;
  if (!s.activeDays) return ['Nothing built here yet. The land is ready whenever you are.'];
  const out: string[] = [];
  const by = new Map<number, number>();
  for (const d of data.days) if (d.count) by.set(weekday(d.date), (by.get(weekday(d.date)) ?? 0) + 1);
  const names = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
  out.push(`${names[[...by].sort((a, b) => b[1] - a[1])[0][0]]} are your most common building day.`);
  const months = new Map<number, number>();
  for (const d of data.days) if (d.count) months.set(+d.date.slice(5, 7) - 1, (months.get(+d.date.slice(5, 7) - 1) ?? 0) + 1);
  const top = [...months].sort((a, b) => b[1] - a[1])[0];
  out.push(`${MONTHS[top[0]]} is your liveliest district, with ${top[1]} active days.`);
  if (s.comebacks) out.push(`You came back after a longer break ${s.comebacks === 1 ? 'once' : `${s.comebacks} times`}. The city kept everything.`);
  const weakest = [...score.metrics].filter((m) => m.id !== 'volume').sort((a, b) => a.value - b.value)[0];
  const tips: Record<string, string> = {
    coverage: 'A few more ordinary days would do more for this city than one enormous one.',
    weekly: 'Three separate days in a week is all it takes to fill that week.',
    monthly: 'Ten active days makes a month whole. The quiet months are where the city can grow.',
    distribution: 'Spreading work over more weeks would even out the skyline.',
    streak: 'Short runs count. Weekends off never break your rhythm here.',
    momentum: 'Recent weeks are quieter than your usual. The gardens are enjoying it.',
  };
  if (weakest.value < 85 && tips[weakest.id]) out.push(tips[weakest.id]);
  return out;
}
