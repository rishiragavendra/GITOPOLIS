export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { z } from 'zod';
import { fail, handler, readJson } from '@/lib/server/http';
import { linkedinConfigured, publish, TOKEN_COOKIE } from '@/lib/server/linkedin';
import { openCookie, sameOrigin } from '@/lib/server/session';

const Body = z.object({ text: z.string().trim().min(1).max(2800), image: z.string().max(4_000_000).regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/).nullable() }).strict();

export const POST = handler(async (req) => {
  if (!sameOrigin(req)) return fail(403, 'forbidden', 'This request came from another site.');
  if (!linkedinConfigured()) return fail(503, 'not_configured', 'Direct LinkedIn posting is not set up on this server.');
  const token = await openCookie(TOKEN_COOKIE);
  if (!token) return fail(401, 'connect', 'Connect LinkedIn first.');
  const b = Body.parse(await readJson(req, 4_100_000));
  try {
    const id = await publish(token, b.text, b.image ? Buffer.from(b.image.split(',')[1], 'base64') : null);
    return Response.json({ id, url: id ? `https://www.linkedin.com/feed/update/${id}` : 'https://www.linkedin.com/feed/' });
  } catch {
    return fail(502, 'linkedin', 'LinkedIn did not accept the post. Reconnect and try again.');
  }
}, { name: 'li-post', limit: 6 });
