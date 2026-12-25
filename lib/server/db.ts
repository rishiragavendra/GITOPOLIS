import 'server-only';

/** Optional Supabase storage through its REST API. Nothing here runs unless both variables are set. */
const url = () => process.env.SUPABASE_URL;
const key = () => process.env.SUPABASE_SERVICE_ROLE_KEY;
export const dbConfigured = () => Boolean(url() && key());

export async function saveShare(config: Record<string, unknown>): Promise<string | null> {
  try {
    const res = await fetch(new URL('/rest/v1/city_shares', url()), {
      method: 'POST',
      headers: { apikey: key()!, Authorization: `Bearer ${key()}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
      body: JSON.stringify({ login: config.user, config, generator_version: 1 }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    return ((await res.json()) as { id: string }[])[0]?.id ?? null;
  } catch {
    return null; // a missing database must never break sharing
  }
}
