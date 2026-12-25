import 'server-only';
import type { Dataset } from '@/types';
import { GitHubError } from '../github/errors';
import { fetchCalendarDataset } from '../github/graphql';
import { fetchPublicDataset } from '../github/public';
import { resolveRange } from '../github/range';
import { parseGitHubLogin } from '../github/username';
import { SwrCache } from './cache';

const cache = new SwrCache<Dataset>();
export const hasToken = () => Boolean(process.env.GITHUB_TOKEN);

export function requireLogin(input: string | null) {
  const login = input ? parseGitHubLogin(input) : null;
  if (!login) throw new GitHubError('invalid_username');
  return login;
}

export async function getDataset(q: URLSearchParams, key = 'user'): Promise<Dataset> {
  const login = requireLogin(q.get(key));
  const range = resolveRange({ year: q.get('year'), from: q.get('from'), to: q.get('to') });
  const token = process.env.GITHUB_TOKEN;
  const { value, stale } = await cache.get(`${login.toLowerCase()}|${range.from}|${range.to}|${token ? 'c' : 'p'}`, () =>
    token ? fetchCalendarDataset(login, range, token) : fetchPublicDataset(login, range),
  );
  return stale ? { ...value, stale: true, notes: [...value.notes, 'GitHub could not be reached, so this is the last saved copy.'] } : value;
}
