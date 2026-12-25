export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { handler } from '@/lib/server/http';
import { linkedinConfigured, TOKEN_COOKIE } from '@/lib/server/linkedin';
import { openCookie } from '@/lib/server/session';

export const GET = handler(async () => Response.json({ available: linkedinConfigured(), connected: linkedinConfigured() && Boolean(await openCookie(TOKEN_COOKIE)) }, { headers: { 'Cache-Control': 'no-store' } }), { name: 'li-status', limit: 60 });
