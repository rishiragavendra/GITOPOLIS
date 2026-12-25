export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { hasToken } from '@/lib/server/service';
import { dbConfigured } from '@/lib/server/db';
import { authConfig } from '@/lib/server/session';
import { linkedinConfigured } from '@/lib/server/linkedin';

export async function GET() {
  return Response.json({
    ok: true,
    githubData: hasToken() ? 'calendar' : 'public-search',
    database: dbConfigured(),
    linkedin: linkedinConfigured(),
    signIn: authConfig(),
    time: new Date().toISOString(),
  }, { headers: { 'Cache-Control': 'no-store' } });
}
