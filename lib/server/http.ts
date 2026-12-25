import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { GitHubError } from '../github/errors';

/** Sliding one-minute window per client address. Per instance, so a floor rather than a guarantee. */
const windows = new Map<string, number[]>();
export function allow(key: string, limit: number, now = Date.now()) {
  const hits = (windows.get(key) ?? []).filter((t) => now - t < 60_000);
  if (hits.length >= limit) { windows.set(key, hits); return false; }
  hits.push(now);
  windows.set(key, hits);
  if (windows.size > 5000) for (const [k, v] of windows) if (now - v[v.length - 1] > 60_000) windows.delete(k);
  return true;
}

export const clientKey = (req: Request) => (req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'local').trim();

export function fail(status: number, code: string, message: string, headers?: Record<string, string>) {
  return NextResponse.json({ error: { code, message } }, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

export function handler(fn: (req: Request) => Promise<Response>, o: { limit?: number; name: string }) {
  return async (req: Request) => {
    if (!allow(`${o.name}:${clientKey(req)}`, o.limit ?? 40)) return fail(429, 'rate_limited', 'Too many requests. Wait a minute, then try again.', { 'Retry-After': '60' });
    try {
      return await fn(req);
    } catch (e) {
      if (e instanceof GitHubError) return fail(e.status === 499 ? 400 : e.status, e.code, e.message, e.retryAfter ? { 'Retry-After': String(e.retryAfter) } : undefined);
      if (e instanceof ZodError) return fail(400, 'invalid_request', 'Some of those values are not valid.');
      console.error(`[${o.name}]`, e instanceof Error ? e.name : 'unknown error'); // no messages: they could hold input or secrets
      return fail(500, 'internal', 'Something went wrong on the server.');
    }
  };
}

export const cached = (data: unknown, seconds = 900) =>
  NextResponse.json(data, { headers: { 'Cache-Control': `public, max-age=60, s-maxage=${seconds}, stale-while-revalidate=86400` } });

export async function readJson(req: Request, maxBytes = 16_384): Promise<unknown> {
  const text = await req.text();
  if (text.length > maxBytes) throw new ZodError([]);
  try { return JSON.parse(text); } catch { throw new ZodError([]); }
}
