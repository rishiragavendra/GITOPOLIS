/** All synthetic. None of this describes a real person. Letters follow the test plan in TEST_REPORT.md. */
import { eachDay } from '@/lib/calendar/dates';
import { patternDays } from '@/lib/data/synthetic';
import type { DayCount } from '@/types';

const year = (y = 2025) => eachDay(`${y}-01-01`, `${y}-12-31`);
const fill = (f: (d: string, i: number) => number, y = 2025): DayCount[] => year(y).map((date, i) => ({ date, count: f(date, i) }));
export const A_empty = fill(() => 0);
export const B_single = fill((d) => (d === '2025-05-20' ? 1 : 0));
export const C_daily = fill(() => 1);
export const D_threeDays = fill((d) => (['2025-02-10', '2025-02-11', '2025-09-01'].includes(d) ? (d === '2025-02-10' ? 34 : 33) : 0));
export const E_spread = patternDays({ perDay: 2, daysPerWeek: 3, weeks: 50, breakWeeks: 0, burst: 0 }, '2025-01-01', '2025-12-31', 'E');
export const F_consistent = patternDays({ perDay: 12, daysPerWeek: 6, weeks: 53, breakWeeks: 0, burst: 0.1 }, '2025-01-01', '2025-12-31', 'F');
export const G_newAccount = eachDay('2025-01-01', '2025-01-12').map((date, i) => ({ date, count: i % 2 ? 3 : 0 }));
export const H_leap = fill((_, i) => (i % 3 === 0 ? 2 : 0), 2024);
export const I_extreme = fill((_, i) => (i % 7 === 0 ? 4_000_000 : 1));
export const weekdays = fill((d) => ([0, 6].includes(new Date(d).getUTCDay()) ? 0 : 4));
export const developerA = fill((d) => ({ '2025-03-14': 340, '2025-03-15': 380, '2025-08-09': 280 })[d] ?? 0);
export const developerB = (() => { const on = year().filter((_, i) => [1, 2, 3, 5].includes(i % 7) && i < 351); return fill((d) => (on.includes(d) ? 5 : 0)); })();
