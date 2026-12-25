import type { Dataset, DayCount, LanguageShare, Profile, YearSummary } from '@/types';
import { addDays, normalizeDays } from '../calendar/dates';
import { GitHubError, type GitHubErrorCode } from '../github/errors';
import { fetchPublicDataset } from '../github/public';
import { type Range, resolveRange, yearsSince } from '../github/range';
import { parseGitHubLogin } from '../github/username';
import { classify, SUSTAINED_SCORE } from '../scoring/levels';
import { computeScore } from '../scoring/score';
import { BASE, STATIC } from '../site';

export interface Query { user: string; year?: string | null; from?: string | null; to?: string | null }
/** Written by the scheduled workflow from GitHub's contribution calendar. `years` maps a year to one count per day from 1 January. */
export interface Snapshot { profile: Profile; languages: LanguageShare[]; years: Record<string, number[]>; restricted: Record<string, number>; fetchedAt: string }

const expand = (y: number, counts: number[]): DayCount[] => counts.map((count, i) => ({ date: addDays(`${y}-01-01`, i), count }));

export function fromSnapshot(s: Snapshot, range: Range): Dataset {
  const all = Object.entries(s.years).flatMap(([y, c]) => expand(+y, c));
  // Days after the snapshot are unknown, not idle.
  const known = s.fetchedAt.slice(0, 10), days = normalizeDays(all, range.from, range.to, known);
  const history: YearSummary[] = Object.entries(s.years).filter(([y]) => +y !== range.year).map(([y, c]) => { const d = expand(+y, c), q = computeScore(d); return { year: +y, total: q.stats.total, activeDays: q.stats.activeDays, score: q.total, level: classify(q).level, sustained: q.total >= SUSTAINED_SCORE, days: d }; });
  const hidden = range.year ? s.restricted[range.year] : 0;
  return { source: 'snapshot', profile: s.profile, range, days, total: days.reduce((a, d) => a + d.count, 0), breakdown: null, languages: s.languages, years: yearsSince(s.profile.createdAt), history, fetchedAt: s.fetchedAt,
    notes: ['Exact daily counts from GitHub’s contribution calendar, refreshed once a day.', ...(hidden ? [`${hidden.toLocaleString('en')} private contributions are included as anonymous totals.`] : [])] };
}

async function fromServer(q: Query, signal?: AbortSignal): Promise<Dataset> {
  const p = new URLSearchParams({ user: q.user }); for (const k of ['year', 'from', 'to'] as const) if (q[k]) p.set(k, q[k]!);
  let r: Response; try { r = await fetch(`/api/github/contributions?${p}`, { signal }); } catch { throw new GitHubError(signal?.aborted ? 'cancelled' : 'network'); }
  if (r.ok) return r.json();
  const body = (await r.json().catch(() => null)) as { error?: { code?: GitHubErrorCode } } | null;
  throw new GitHubError(body?.error?.code && ['invalid_username', 'invalid_range', 'not_found', 'rate_limited', 'timeout', 'network', 'unauthorized'].includes(body.error.code) ? body.error.code : 'upstream', Number(r.headers.get('retry-after')) || undefined);
}

export async function loadDataset(q: Query, signal?: AbortSignal): Promise<Dataset> {
  const login = parseGitHubLogin(q.user); if (!login) throw new GitHubError('invalid_username');
  const range = resolveRange(q);
  if (!STATIC) return fromServer({ ...q, user: login }, signal);
  try {
    const r = await fetch(`${BASE}/snapshots/${login.toLowerCase()}.json`, { signal });
    if (r.ok && r.headers.get('content-type')?.includes('json')) return fromSnapshot((await r.json()) as Snapshot, range);
  } catch { if (signal?.aborted) throw new GitHubError('cancelled'); }
  const key = `gitopolis:${login.toLowerCase()}:${range.from}:${range.to}`;
  try { const c = JSON.parse(sessionStorage.getItem(key) ?? 'null') as { at: number; d: Dataset } | null; if (c && Date.now() - c.at < 30 * 60_000) return c.d; } catch { /* storage may be blocked */ }
  const d = await fetchPublicDataset(login, range, { signal });
  try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), d })); } catch { /* fine without */ }
  return d;
}
export const SOURCE_LABEL: Record<Dataset['source'], string> = { calendar: 'GitHub contribution calendar', snapshot: 'GitHub contribution calendar', 'public-search': 'Public GitHub activity', demo: 'Demonstration, not a real account', lab: 'Simulation, not a real account' };
