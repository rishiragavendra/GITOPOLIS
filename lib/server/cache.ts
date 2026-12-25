import { GitHubError } from '../github/errors';

/**
 * Fresh for `ttl`, usable as a stale fallback for `staleTtl`, and concurrent
 * callers share one request. Lives in memory: every serverless instance has its
 * own copy, so the CDN headers on the API routes do the durable caching.
 */
export class SwrCache<T> {
  private map = new Map<string, { value: T; at: number }>();
  private inflight = new Map<string, Promise<T>>();
  constructor(private ttl = 15 * 60_000, private staleTtl = 24 * 3600_000, private max = 300) {}

  async get(key: string, load: () => Promise<T>): Promise<{ value: T; stale: boolean }> {
    const hit = this.map.get(key);
    if (hit && Date.now() - hit.at < this.ttl) return { value: hit.value, stale: false };
    let p = this.inflight.get(key);
    if (!p) {
      p = load().finally(() => this.inflight.delete(key));
      this.inflight.set(key, p);
    }
    try {
      const value = await p;
      this.map.delete(key);
      this.map.set(key, { value, at: Date.now() });
      if (this.map.size > this.max) this.map.delete(this.map.keys().next().value!);
      return { value, stale: false };
    } catch (e) {
      const permanent = e instanceof GitHubError && ['not_found', 'invalid_username', 'invalid_range'].includes(e.code);
      if (hit && !permanent && Date.now() - hit.at < this.staleTtl) return { value: hit.value, stale: true };
      throw e;
    }
  }
}
