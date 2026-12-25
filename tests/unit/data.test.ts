import { afterEach, describe, expect, it, vi } from 'vitest';
import { eachDay, isLeap, normalizeDays } from '@/lib/calendar/dates';
import { fromSnapshot } from '@/lib/data/client';
import { GitHubError } from '@/lib/github/errors';
import { fetchCalendarDataset } from '@/lib/github/graphql';
import { githubFetch } from '@/lib/github/http';
import { fetchPublicDataset } from '@/lib/github/public';
import { resolveRange, yearsSince } from '@/lib/github/range';
import { parseGitHubLogin } from '@/lib/github/username';
import { SwrCache } from '@/lib/server/cache';
import { allow } from '@/lib/server/http';
import { escapeCommentary } from '@/lib/server/linkedin';
import { decodeSession, encodeSession } from '@/lib/server/session';

const json = (b: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(b), { status, headers });
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); vi.unstubAllEnvs(); });

describe('username parsing', () => {
  it.each([['rishiragavendra', 'rishiragavendra'], ['@octocat', 'octocat'], ['github.com/octocat', 'octocat'], ['https://github.com/octocat/', 'octocat'], ['https://www.github.com/octocat?tab=repositories#x', 'octocat'], ['  HTTP://GitHub.com/octocat/hello-world ', 'octocat'], ['a-b', 'a-b']])('%s', (i, o) => expect(parseGitHubLogin(i)).toBe(o));
  it.each(['', '-bad', 'bad-', 'a--b', 'a'.repeat(40), 'https://evil.com/octocat', 'https://github.com.evil.com/octocat', 'https://user:pw@github.com/octocat', 'http://github.com:8080/octocat', 'javascript:alert(1)', 'github.com/settings', '../../etc/passwd', 'octo cat', '<script>'])('rejects %s', (i) => expect(parseGitHubLogin(i)).toBeNull());
});

describe('dates', () => {
  it('knows leap years', () => { expect(eachDay('2024-01-01', '2024-12-31')).toHaveLength(366); expect(eachDay('2025-01-01', '2025-12-31')).toHaveLength(365); expect([2000, 1900, 2024, 2025].map(isLeap)).toEqual([true, false, true, false]); });
  it('never turns future days into idle days', () => { const d = normalizeDays([{ date: '2026-03-02', count: 4 }], '2026-01-01', '2026-12-31', '2026-03-10'); expect(d).toHaveLength(69); expect(d.at(-1)!.date).toBe('2026-03-10'); expect(normalizeDays([], '2027-01-01', '2027-12-31', '2026-03-10')).toEqual([]); });
  it('validates ranges', () => { const now = new Date('2026-06-01'); expect(resolveRange({ year: '2024' }, now).to).toBe('2024-12-31'); expect(resolveRange({ from: '2025-07-01', to: '2026-06-30' }, now).year).toBeNull(); for (const q of [{ year: '2027' }, { year: '1999' }, { year: 'x' }, { from: '2025-01-01', to: '2026-03-01' }, { from: '2025-02-30', to: '2025-03-01' }, { from: '2025-03-02', to: '2025-03-01' }]) expect(() => resolveRange(q, now)).toThrow(GitHubError); expect(yearsSince('2024-05-01T00:00:00Z', now)).toEqual([2026, 2025, 2024]); });
});

describe('GitHub client', () => {
  it('only ever talks to api.github.com', async () => { const f = vi.fn(async () => json({ ok: 1 })); vi.stubGlobal('fetch', f); await githubFetch('/users/x'); expect(String(f.mock.calls[0]?.[0 as never])).toBe('https://api.github.com/users/x'); await expect(githubFetch('https://evil.com')).rejects.toThrow(); expect(f).toHaveBeenCalledTimes(1); });
  it('reports a rate limit with a wait time', async () => { vi.stubGlobal('fetch', vi.fn(async () => json({}, 403, { 'x-ratelimit-remaining': '0', 'retry-after': '42' }))); await expect(githubFetch('/x')).rejects.toMatchObject({ code: 'rate_limited', retryAfter: 42 }); });
  it('maps a missing profile and a bad token', async () => { vi.stubGlobal('fetch', vi.fn(async () => json({}, 404))); await expect(githubFetch('/x')).rejects.toMatchObject({ code: 'not_found' }); vi.stubGlobal('fetch', vi.fn(async () => json({}, 401))); await expect(githubFetch('/x')).rejects.toMatchObject({ code: 'unauthorized' }); });
  it('retries a server error, then recovers', async () => { const f = vi.fn().mockResolvedValueOnce(json({}, 502)).mockResolvedValueOnce(json({ ok: 1 })); vi.stubGlobal('fetch', f); await expect(githubFetch('/x')).resolves.toEqual({ ok: 1 }); expect(f).toHaveBeenCalledTimes(2); });
  it('gives up on network failure', async () => { vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline'); })); await expect(githubFetch('/x', { retries: 0 })).rejects.toMatchObject({ code: 'network' }); });
});

describe('calendar mode', () => {
  const cal = (days: [string, number][]) => ({ totalContributions: 0, weeks: [{ contributionDays: days.map(([date, contributionCount]) => ({ date, contributionCount })) }] });
  it('keeps exact daily counts and asks for earlier years', async () => {
    vi.useFakeTimers({ now: new Date('2026-02-10T12:00:00Z'), toFake: ['Date'] });
    const bodies: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_u: string, i: RequestInit) => { const b = String(i.body); bodies.push(b); return b.includes('selected') ? json({ data: { user: { login: 'X', name: null, avatarUrl: '', bio: null, url: '', createdAt: '2025-01-01T00:00:00Z', followers: { totalCount: 1 }, following: { totalCount: 1 }, repositories: { totalCount: 1, nodes: [{ primaryLanguage: { name: 'Go', color: '#0af' } }] }, selected: { totalCommitContributions: 7, totalPullRequestContributions: 0, totalIssueContributions: 0, totalPullRequestReviewContributions: 0, restrictedContributionsCount: 2, contributionCalendar: cal([['2026-01-05', 7], ['2026-12-30', 99]]) } } } }) : json({ data: { user: { y2025: { contributionCalendar: cal([['2025-06-01', 3]]) } } } }); }));
    const d = await fetchCalendarDataset('x', resolveRange({ year: '2026' }), 'token');
    expect(d.total).toBe(7); expect(d.days).toHaveLength(41); expect(d.days[4]).toEqual({ date: '2026-01-05', count: 7 }); expect(d.history[0]).toMatchObject({ year: 2025, total: 3 }); expect(d.notes.join()).toContain('2 private'); expect(bodies).toHaveLength(2);
  });
  it('turns a GraphQL not-found into a clear error', async () => { vi.stubGlobal('fetch', vi.fn(async () => json({ data: { user: null }, errors: [{ type: 'NOT_FOUND' }] }))); await expect(fetchCalendarDataset('x', resolveRange({}), 't')).rejects.toMatchObject({ code: 'not_found' }); });
});

describe('token-free mode', () => {
  const profile = { login: 'X', name: 'X', avatar_url: '', bio: null, html_url: '', created_at: '2024-01-01T00:00:00Z', public_repos: 1, followers: 0, following: 0, type: 'User' };
  const serve = (commits: { total: number; items: { sha: string; date: string }[] }) => vi.fn(async (u: string) => u.includes('/search/commits') ? json({ total_count: commits.total, items: /&page=1$/.test(u) ? commits.items.map((c) => ({ sha: c.sha, commit: { author: { date: c.date } } })) : [] }) : u.includes('/search/issues') ? json({ total_count: u.includes('pull-request') ? 1 : 0, items: u.includes('pull-request') ? [{ created_at: '2025-03-01T10:00:00Z' }] : [] }) : u.includes('/repos') ? json([{ language: 'Go', fork: false }, { language: 'C', fork: true }]) : json(profile));
  it('counts by the author’s own date and drops duplicates', async () => { vi.stubGlobal('fetch', serve({ total: 3, items: [{ sha: 'a', date: '2025-03-01T23:30:00.000+05:30' }, { sha: 'a', date: '2025-03-01T23:30:00.000+05:30' }, { sha: 'b', date: '2025-03-02T01:00:00.000+05:30' }] })); const d = await fetchPublicDataset('x', resolveRange({ year: '2025' })); expect(d.source).toBe('public-search'); expect(d.days.find((q) => q.date === '2025-03-01')!.count).toBe(2); expect(d.days.find((q) => q.date === '2025-03-02')!.count).toBe(1); expect(d.languages).toHaveLength(1); });
  it('leaves unknown early days out instead of calling them idle', async () => { vi.stubGlobal('fetch', serve({ total: 5000, items: [{ sha: 'a', date: '2025-10-10T00:00:00Z' }, { sha: 'b', date: '2025-09-01T00:00:00Z' }] })); const d = await fetchPublicDataset('x', resolveRange({ year: '2025' })); expect(d.range.from).toBe('2025-09-02'); expect(d.days[0].date).toBe('2025-09-02'); expect(d.notes.join()).toContain('not counted as idle'); });
});

describe('snapshots', () => { it('treats days after the snapshot as unknown', () => { const d = fromSnapshot({ profile: { login: 'x', name: null, avatarUrl: null, bio: null, url: '', createdAt: '2025-01-01T00:00:00Z', publicRepos: 0, followers: 0, following: 0 }, languages: [], years: { 2025: Array(365).fill(1), 2026: [1, 0, 2] }, restricted: {}, fetchedAt: '2026-01-03T04:00:00Z' }, resolveRange({ year: '2026' }, new Date('2026-06-01'))); expect(d.days).toHaveLength(3); expect(d.total).toBe(3); expect(d.history[0]).toMatchObject({ year: 2025, activeDays: 365, sustained: true }); }); });

describe('server guards', () => {
  it('serves stale data when GitHub fails, but not for a missing user', async () => { const c = new SwrCache<number>(0, 60_000); await c.get('k', async () => 1); await expect(c.get('k', async () => { throw new GitHubError('network'); })).resolves.toEqual({ value: 1, stale: true }); await expect(c.get('k', async () => { throw new GitHubError('not_found'); })).rejects.toThrow(); });
  it('shares one request between simultaneous callers', async () => { const c = new SwrCache<number>(), f = vi.fn(async () => 5); await Promise.all([c.get('a', f), c.get('a', f), c.get('a', f)]); expect(f).toHaveBeenCalledTimes(1); });
  it('limits by minute', () => { const t = 1e6; for (let i = 0; i < 3; i++) expect(allow('z', 3, t)).toBe(true); expect(allow('z', 3, t)).toBe(false); expect(allow('z', 3, t + 60_001)).toBe(true); });
  it('signs sessions, rejects tampering, and rechecks rights', () => { vi.stubEnv('AUTH_SECRET', 'x'.repeat(40)); vi.stubEnv('ADMIN_EMAILS', 'owner@example.com'); const t = encodeSession({ email: 'owner@example.com', admin: true, exp: Date.now() + 1000 }); expect(decodeSession(t)?.admin).toBe(true); expect(decodeSession(t.replace(/^./, 'A'))).toBeNull(); expect(decodeSession(encodeSession({ email: 'guest@example.com', admin: true, exp: Date.now() + 1000 }))?.admin).toBe(false); expect(decodeSession(encodeSession({ email: 'owner@example.com', admin: true, exp: 1 }))).toBeNull(); vi.stubEnv('ADMIN_EMAILS', ''); expect(decodeSession(t)?.admin).toBe(false); });
  it('escapes LinkedIn formatting but keeps hashtags', () => expect(escapeCommentary('a (b) @c #d')).toBe('a \\(b\\) \\@c #d'));
});
