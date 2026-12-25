import { GitHubError } from './errors';

/** The only upstream this app ever contacts for data. */
const API = 'https://api.github.com';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function githubFetch<T>(path: string, o: { token?: string; body?: unknown; signal?: AbortSignal; timeoutMs?: number; retries?: number } = {}): Promise<T> {
  if (!path.startsWith('/')) throw new GitHubError('upstream');
  const retries = o.retries ?? 2;
  for (let attempt = 0; ; attempt++) {
    const timeout = AbortSignal.timeout(o.timeoutMs ?? 12_000);
    const signal = o.signal ? AbortSignal.any([o.signal, timeout]) : timeout;
    let res: Response;
    try {
      res = await fetch(API + path, {
        method: o.body ? 'POST' : 'GET',
        headers: {
          Accept: 'application/vnd.github+json',
          ...(o.token ? { Authorization: `Bearer ${o.token}` } : {}),
          ...(o.body ? { 'Content-Type': 'application/json' } : {}),
          ...(typeof window === 'undefined' ? { 'User-Agent': 'gitopolis' } : {}),
        },
        body: o.body ? JSON.stringify(o.body) : undefined,
        signal,
        cache: 'no-store',
      });
    } catch {
      if (o.signal?.aborted) throw new GitHubError('cancelled');
      if (attempt < retries) { await sleep(400 * 2 ** attempt); continue; }
      throw new GitHubError(timeout.aborted ? 'timeout' : 'network');
    }
    if (res.ok) return (await res.json()) as T;
    if (res.status === 401) throw new GitHubError('unauthorized');
    if (res.status === 404) throw new GitHubError('not_found');
    if (res.status === 429 || (res.status === 403 && (res.headers.get('x-ratelimit-remaining') === '0' || res.headers.has('retry-after')))) {
      const reset = Number(res.headers.get('x-ratelimit-reset'));
      const after = Number(res.headers.get('retry-after')) || (reset ? Math.ceil(reset - Date.now() / 1000) : 60);
      throw new GitHubError('rate_limited', Math.min(3600, Math.max(1, after)));
    }
    if (res.status >= 500 && attempt < retries) { await sleep(400 * 2 ** attempt); continue; }
    throw new GitHubError('upstream');
  }
}
