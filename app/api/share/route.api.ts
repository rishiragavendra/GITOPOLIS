export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { z } from 'zod';
import { GitHubError } from '@/lib/github/errors';
import { isValidLogin } from '@/lib/github/username';
import { dbConfigured, saveShare } from '@/lib/server/db';
import { handler, readJson } from '@/lib/server/http';

const Body = z.object({
  user: z.string().max(39),
  year: z.number().int().min(2008).max(2100),
  theme: z.enum(['terra', 'sakura']),
  name: z.string().trim().max(40).optional(),
  hour: z.number().min(0).max(24).optional(),
  season: z.enum(['spring', 'summer', 'autumn', 'winter']).optional(),
  weather: z.enum(['clear', 'cloudy', 'rain', 'mist', 'snow']).optional(),
}).strict();

/** Links carry the view in the URL, so sharing works with no database. With one, the record is stored too. */
export const POST = handler(async (req) => {
  const b = Body.parse(await readJson(req));
  if (!isValidLogin(b.user)) throw new GitHubError('invalid_username');
  const q = new URLSearchParams({ year: String(b.year), theme: b.theme });
  if (b.name) q.set('name', b.name);
  if (b.hour !== undefined) q.set('hour', String(b.hour));
  if (b.season) q.set('season', b.season);
  if (b.weather) q.set('weather', b.weather);
  const saved = dbConfigured() ? await saveShare(b) : null;
  return Response.json({ path: `/city/${b.user}?${q}`, id: saved }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
}, { name: 'share', limit: 15 });
