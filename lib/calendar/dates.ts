const DAY = 86_400_000;

export const toMs = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
export const toIso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const addDays = (iso: string, n: number) => toIso(toMs(iso) + n * DAY);
export const diffDays = (a: string, b: string) => Math.round((toMs(b) - toMs(a)) / DAY);
export const weekday = (iso: string) => new Date(toMs(iso)).getUTCDay(); // 0 = Sunday, like GitHub
export const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
export const daysInMonth = (y: number, m0: number) => new Date(Date.UTC(y, m0 + 1, 0)).getUTCDate();
export const todayIso = (now: Date = new Date()) => now.toISOString().slice(0, 10);
export const isIsoDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && toIso(toMs(s)) === s;

export function eachDay(from: string, to: string): string[] {
  const out: string[] = [];
  for (let t = toMs(from), e = toMs(to); t <= e; t += DAY) out.push(toIso(t));
  return out;
}

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function prettyDate(iso: string) {
  return `${WEEKDAYS[weekday(iso)]} ${+iso.slice(8, 10)} ${MONTHS[+iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`;
}

/** Fill gaps with zero, clip to the range, and drop anything after today. */
export function normalizeDays(days: { date: string; count: number }[], from: string, to: string, today = todayIso()) {
  const end = to < today ? to : today;
  if (end < from) return [];
  const map = new Map<string, number>();
  for (const d of days) map.set(d.date, (map.get(d.date) ?? 0) + Math.max(0, Math.floor(d.count) || 0));
  return eachDay(from, end).map((date) => ({ date, count: map.get(date) ?? 0 }));
}
