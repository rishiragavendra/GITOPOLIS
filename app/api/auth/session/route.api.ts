export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { handler } from '@/lib/server/http';
import { authConfig, endSession, readSession, sameOrigin } from '@/lib/server/session';

export const GET = handler(async () => {
  const s = await readSession();
  return Response.json({ email: s?.email ?? null, admin: s?.admin ?? false, methods: authConfig() }, { headers: { 'Cache-Control': 'no-store' } });
}, { name: 'session', limit: 120 });

export const DELETE = handler(async (req) => {
  if (!sameOrigin(req)) return new Response(null, { status: 403 });
  await endSession();
  return new Response(null, { status: 204 });
}, { name: 'session-end' });
