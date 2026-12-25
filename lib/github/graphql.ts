import type { Breakdown, Dataset, DayCount, LanguageShare, Profile, YearSummary } from '@/types';
import { normalizeDays, todayIso } from '../calendar/dates';
import { computeScore } from '../scoring/score';
import { classify, SUSTAINED_SCORE } from '../scoring/levels';
import { GitHubError } from './errors';
import { githubFetch } from './http';
import { type Range, yearsSince } from './range';

interface Calendar { totalContributions: number; weeks: { contributionDays: { date: string; contributionCount: number }[] }[] }
interface Collection {
  totalCommitContributions: number; totalPullRequestContributions: number; totalIssueContributions: number;
  totalPullRequestReviewContributions: number; restrictedContributionsCount: number; contributionCalendar: Calendar;
}
interface UserNode {
  login: string; name: string | null; avatarUrl: string; bio: string | null; url: string; createdAt: string;
  followers: { totalCount: number }; following: { totalCount: number };
  repositories: { totalCount: number; nodes: { primaryLanguage: { name: string; color: string | null } | null }[] };
  selected: Collection;
}

const CAL = 'contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }';
const MAIN = `query($login:String!,$from:DateTime!,$to:DateTime!){ user(login:$login){
  login name avatarUrl(size:256) bio url createdAt followers{totalCount} following{totalCount}
  repositories(first:100,ownerAffiliations:OWNER,isFork:false,privacy:PUBLIC,orderBy:{field:PUSHED_AT,direction:DESC}){ totalCount nodes{ primaryLanguage{ name color } } }
  selected: contributionsCollection(from:$from,to:$to){ totalCommitContributions totalPullRequestContributions totalIssueContributions totalPullRequestReviewContributions restrictedContributionsCount ${CAL} }
}}`;

const start = (d: string) => `${d}T00:00:00Z`;
const end = (d: string) => `${d}T23:59:59Z`;
const flatten = (c: Calendar): DayCount[] => c.weeks.flatMap((w) => w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount })));

async function gql<T>(query: string, variables: Record<string, unknown>, token: string, signal?: AbortSignal): Promise<T> {
  const r = await githubFetch<{ data?: T; errors?: { type?: string }[] }>('/graphql', { token, body: { query, variables }, signal, timeoutMs: 20_000 });
  if (r.errors?.length) {
    const type = r.errors[0].type;
    if (type === 'NOT_FOUND') throw new GitHubError('not_found');
    if (type === 'RATE_LIMITED') throw new GitHubError('rate_limited', 60);
    throw new GitHubError('upstream');
  }
  if (!r.data) throw new GitHubError('upstream');
  return r.data;
}

function summarize(year: number, days: DayCount[]): YearSummary {
  const s = computeScore(days);
  return { year, total: s.stats.total, activeDays: s.stats.activeDays, score: s.total, level: classify(s).level, sustained: s.total >= SUSTAINED_SCORE, days };
}

/** Year-by-year, four years a request, newest twelve years at most. */
export async function fetchHistory(login: string, years: number[], token: string, signal?: AbortSignal): Promise<YearSummary[]> {
  const list = years.slice(0, 12);
  const out: YearSummary[] = [];
  for (let i = 0; i < list.length; i += 4) {
    const chunk = list.slice(i, i + 4);
    const q = `query($login:String!){ user(login:$login){ ${chunk.map((y) => `y${y}: contributionsCollection(from:"${start(`${y}-01-01`)}",to:"${end(`${y}-12-31`)}"){ ${CAL} }`).join(' ')} } }`;
    const d = await gql<{ user: Record<string, { contributionCalendar: Calendar }> | null }>(q, { login }, token, signal);
    if (!d.user) throw new GitHubError('not_found');
    for (const y of chunk) out.push(summarize(y, normalizeDays(flatten(d.user[`y${y}`].contributionCalendar), `${y}-01-01`, `${y}-12-31`)));
  }
  return out;
}

export async function fetchCalendarDataset(login: string, range: Range, token: string, signal?: AbortSignal): Promise<Dataset> {
  const d = await gql<{ user: UserNode | null }>(MAIN, { login, from: start(range.from), to: end(range.to) }, token, signal);
  if (!d.user) throw new GitHubError('not_found');
  const u = d.user;
  const profile: Profile = { login: u.login, name: u.name, avatarUrl: u.avatarUrl, bio: u.bio, url: u.url, createdAt: u.createdAt, publicRepos: u.repositories.totalCount, followers: u.followers.totalCount, following: u.following.totalCount };
  const langs = new Map<string, LanguageShare>();
  for (const { primaryLanguage: l } of u.repositories.nodes) if (l) { const e = langs.get(l.name); if (e) e.repos++; else langs.set(l.name, { name: l.name, color: l.color ?? '#8b9a8f', repos: 1 }); }
  const s = u.selected;
  const breakdown: Breakdown = { commits: s.totalCommitContributions, pullRequests: s.totalPullRequestContributions, issues: s.totalIssueContributions, reviews: s.totalPullRequestReviewContributions, restricted: s.restrictedContributionsCount };
  const days = normalizeDays(flatten(s.contributionCalendar), range.from, range.to, todayIso());
  const years = yearsSince(u.createdAt);
  const notes = ['Exact daily counts from GitHub’s contribution calendar. They cover commits, pull requests, issues and reviews.'];
  if (breakdown.restricted) notes.push(`${breakdown.restricted.toLocaleString('en')} private contributions are included as anonymous totals because this person chose to show them.`);
  let history: YearSummary[] = [];
  const earlier = years.filter((y) => y !== range.year);
  if (earlier.length) {
    try { history = await fetchHistory(u.login, earlier, token, signal); }
    catch (e) {
      if (e instanceof GitHubError && e.code === 'cancelled') throw e;
      notes.push('Earlier years could not be loaded this time, so multi-year progress may be lower than it should be.');
    }
  }
  return { source: 'calendar', profile, range, days, total: days.reduce((a, b) => a + b.count, 0), breakdown, languages: [...langs.values()].sort((a, b) => b.repos - a.repos).slice(0, 8), years, history, fetchedAt: new Date().toISOString(), notes };
}
