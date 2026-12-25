import type { Dataset, LanguageShare, Profile } from '@/types';
import { addDays, normalizeDays, todayIso } from '../calendar/dates';
import { GitHubError } from './errors';
import { githubFetch } from './http';
import { type Range, yearsSince } from './range';

/**
 * Token-free route to real data. It uses GitHub's official REST search, so it
 * runs both on the server without a token and in the browser on static hosting.
 * It sees public commits, pull requests and issues only, and says so.
 */

interface RestUser { login: string; name: string | null; avatar_url: string; bio: string | null; html_url: string; created_at: string; public_repos: number; followers: number; following: number; type: string }
interface CommitHit { sha: string; commit: { author: { date: string } } }
interface IssueHit { created_at: string }
interface SearchPage<T> { total_count: number; incomplete_results: boolean; items: T[] }

export async function fetchProfile(login: string, o: { token?: string; signal?: AbortSignal } = {}): Promise<Profile> {
  const u = await githubFetch<RestUser>(`/users/${encodeURIComponent(login)}`, o);
  return { login: u.login, name: u.name, avatarUrl: u.avatar_url, bio: u.bio, url: u.html_url, createdAt: u.created_at, publicRepos: u.public_repos, followers: u.followers, following: u.following };
}

export const LANGUAGE_COLORS: Record<string, string> = { TypeScript: '#3178c6', JavaScript: '#f1e05a', Python: '#3572A5', Java: '#b07219', 'C++': '#f34b7d', C: '#555555', 'C#': '#178600', Go: '#00ADD8', Rust: '#dea584', Ruby: '#701516', PHP: '#4F5D95', Swift: '#F05138', Kotlin: '#A97BFF', Dart: '#00B4AB', HTML: '#e34c26', CSS: '#663399', Shell: '#89e051', 'Jupyter Notebook': '#DA5B0B', Vue: '#41b883', Lua: '#000080' };

/** Languages are a property of repositories. They are never attached to a day. */
export async function fetchLanguages(login: string, o: { token?: string; signal?: AbortSignal } = {}): Promise<LanguageShare[]> {
  const repos = await githubFetch<{ language: string | null; fork: boolean }[]>(`/users/${encodeURIComponent(login)}/repos?per_page=100&sort=pushed&type=owner`, o);
  const map = new Map<string, number>();
  for (const r of repos) if (r.language && !r.fork) map.set(r.language, (map.get(r.language) ?? 0) + 1);
  return [...map].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, n]) => ({ name, repos: n, color: LANGUAGE_COLORS[name] ?? '#8b9a8f' }));
}

const MAX_COMMIT_PAGES = 6; // the anonymous search limit is ten requests a minute

export async function fetchPublicDataset(login: string, range: Range, o: { token?: string; signal?: AbortSignal } = {}): Promise<Dataset> {
  const profile = await fetchProfile(login, o);
  const today = todayIso();
  const to = range.to < today ? range.to : today;
  const q = (s: string) => encodeURIComponent(s);
  const commitsPath = (page: number) => `/search/commits?q=${q(`author:${profile.login} author-date:${range.from}..${to}`)}&sort=author-date&order=desc&per_page=100&page=${page}`;
  const issuesPath = (kind: string) => `/search/issues?q=${q(`author:${profile.login} is:${kind} created:${range.from}..${to}`)}&sort=created&order=desc&per_page=100`;

  const [first, prs, issues, languages] = await Promise.all([
    githubFetch<SearchPage<CommitHit>>(commitsPath(1), o),
    githubFetch<SearchPage<IssueHit>>(issuesPath('pull-request'), o),
    githubFetch<SearchPage<IssueHit>>(issuesPath('issue'), o),
    fetchLanguages(login, o).catch(() => []),
  ]);
  const pages = Math.min(MAX_COMMIT_PAGES, Math.ceil(first.total_count / 100));
  const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, i) => githubFetch<SearchPage<CommitHit>>(commitsPath(i + 2), o)));

  const seen = new Set<string>();
  const hits: { date: string; count: number }[] = [];
  // The timestamp keeps the author's own offset, so its first ten characters are the author's local date.
  for (const c of [first, ...rest].flatMap((p) => p.items)) if (!seen.has(c.sha)) { seen.add(c.sha); hits.push({ date: c.commit.author.date.slice(0, 10), count: 1 }); }
  const commits = hits.length;
  const notes = ['Counts public commits, pull requests and issues that GitHub search can see. Your GitHub profile graph can show more, such as reviews and private work.'];

  // If a list was cut short, older days are unknown rather than idle: start the city where knowledge starts.
  let from = range.from;
  const trim = (items: { date: string }[], total: number) => {
    if (items.length && total > items.length) {
      const oldest = items.reduce((m, x) => (x.date < m ? x.date : m), items[0].date);
      if (addDays(oldest, 1) > from) from = addDays(oldest, 1);
    }
  };
  if (first.total_count > pages * 100) trim(hits.slice(), first.total_count);
  for (const s of [prs, issues]) {
    const items = s.items.map((i) => ({ date: i.created_at.slice(0, 10), count: 1 }));
    trim(items, s.total_count);
    hits.push(...items);
  }
  if (from > to) from = to;
  if (from !== range.from) notes.push(`This account is very active, so token-free mode only reaches back to ${from}. Earlier days are left out, not counted as idle.`);

  const days = normalizeDays(hits.filter((h) => h.date >= from), from, to, today);
  return {
    source: 'public-search', profile, range: { ...range, from }, days, total: days.reduce((s, d) => s + d.count, 0),
    breakdown: { commits, pullRequests: prs.items.length, issues: issues.items.length, reviews: 0, restricted: 0 },
    languages, years: yearsSince(profile.createdAt), history: [], fetchedAt: new Date().toISOString(), notes,
  };
}

export { GitHubError };
