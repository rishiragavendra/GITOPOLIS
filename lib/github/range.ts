import { diffDays, isIsoDate, todayIso } from '../calendar/dates';
import { GitHubError } from './errors';

export interface Range { from: string; to: string; label: string; year: number | null }

export const yearsSince = (createdAt: string | null, now = new Date()) => {
  const end = now.getUTCFullYear();
  const start = createdAt ? Math.max(2008, +createdAt.slice(0, 4)) : end;
  return Array.from({ length: end - start + 1 }, (_, i) => end - i);
};

/** A calendar year, or a custom range touching at most twelve calendar months. */
export function resolveRange(q: { year?: string | null; from?: string | null; to?: string | null }, now = new Date()): Range {
  const today = todayIso(now);
  if (q.from || q.to) {
    const { from, to } = q;
    if (!from || !to || !isIsoDate(from) || !isIsoDate(to) || from > to || from > today || from < '2008-01-01') throw new GitHubError('invalid_range');
    const months = (+to.slice(0, 4) - +from.slice(0, 4)) * 12 + +to.slice(5, 7) - +from.slice(5, 7) + 1;
    if (months > 12 || diffDays(from, to) > 366) throw new GitHubError('invalid_range');
    return { from, to, label: `${from} to ${to}`, year: null };
  }
  const y = q.year ? Number(q.year) : now.getUTCFullYear();
  if (!Number.isInteger(y) || y < 2008 || y > now.getUTCFullYear()) throw new GitHubError('invalid_range');
  return { from: `${y}-01-01`, to: `${y}-12-31`, label: String(y), year: y };
}
