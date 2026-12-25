export const STATIC = process.env.NEXT_PUBLIC_STATIC === '1';
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
export const REPO_URL = 'https://github.com/rishiragavendra/GITOPOLIS';

/** Static hosting cannot answer arbitrary paths, so there the login travels in the query instead. */
export function cityPath(login: string, q: Record<string, string | number | undefined> = {}) {
  const p = new URLSearchParams(); if (STATIC) p.set('u', login);
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== '') p.set(k, String(v));
  const s = p.toString(); return STATIC ? `/city/${s ? `?${s}` : ''}` : `/city/${login}${s ? `?${s}` : ''}`;
}
export const comparePath = (a: string, b: string) => (STATIC ? `/compare/?a=${a}&b=${b}` : `/compare?a=${a}&b=${b}`);
export const absolute = (path: string) => (typeof window === 'undefined' ? path : `${window.location.origin}${BASE}${path}`);
