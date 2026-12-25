export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { z } from 'zod';
import { fail, handler, readJson } from '@/lib/server/http';
import { authConfig, isAdminEmail, safeEqual, sameOrigin, startSession } from '@/lib/server/session';

const Body = z.object({ email: z.email().max(200), passcode: z.string().min(1).max(200) }).strict();

/** Owner sign-in for installs without Google credentials. Five tries a minute. */
export const POST = handler(async (req) => {
  if (!sameOrigin(req)) return fail(403, 'forbidden', 'This request came from another site.');
  if (!authConfig().passcode) return fail(503, 'not_configured', 'Passcode sign-in is not set up on this server.');
  const b = Body.parse(await readJson(req, 1024));
  const ok = safeEqual(b.passcode, process.env.ADMIN_PASSCODE!);
  if (!isAdminEmail(b.email) || !ok) return fail(401, 'denied', 'That email and passcode do not match an administrator.');
  const s = await startSession(b.email);
  return Response.json({ email: s.email, admin: s.admin });
}, { name: 'passcode', limit: 5 });
