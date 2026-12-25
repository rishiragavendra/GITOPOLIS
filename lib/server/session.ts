import 'server-only';
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';

const secret = () => process.env.AUTH_SECRET ?? '';
export const authReady = () => secret().length >= 32;
export const authConfig = () => ({
  google: authReady() && Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
  passcode: authReady() && (process.env.ADMIN_PASSCODE ?? '').length >= 16,
});

export const isAdminEmail = (email: string) =>
  (process.env.ADMIN_EMAILS ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean).includes(email.trim().toLowerCase());

export function safeEqual(a: string, b: string) {
  const h = (s: string) => createHash('sha256').update(s).digest();
  return timingSafeEqual(h(a), h(b));
}

const COOKIE = 'gitopolis_session';
const options = { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production' && process.env.ALLOW_INSECURE_COOKIES !== '1', path: '/' };

export interface Session { email: string; admin: boolean; exp: number }
const sign = (body: string) => createHmac('sha256', secret()).update(body).digest('base64url');

export function encodeSession(s: Session) {
  const body = Buffer.from(JSON.stringify(s)).toString('base64url');
  return `${body}.${sign(body)}`;
}
export function decodeSession(token: string | undefined): Session | null {
  if (!token || !authReady()) return null;
  const [body, mac] = token.split('.');
  if (!body || !mac || !safeEqual(mac, sign(body))) return null;
  try {
    const s = JSON.parse(Buffer.from(body, 'base64url').toString()) as Session;
    // Rights are looked up again on every read, so removing an address takes effect at once.
    return s.exp > Date.now() ? { ...s, admin: isAdminEmail(s.email) } : null;
  } catch { return null; }
}

export async function startSession(email: string) {
  const s: Session = { email: email.toLowerCase(), admin: isAdminEmail(email), exp: Date.now() + 7 * 86_400_000 };
  (await cookies()).set(COOKIE, encodeSession(s), { ...options, maxAge: 7 * 86_400 });
  return s;
}
export const readSession = async () => decodeSession((await cookies()).get(COOKIE)?.value);
export const endSession = async () => (await cookies()).delete(COOKIE);

/** Short-lived encrypted cookies: OAuth state and the LinkedIn access token. */
const aes = () => createHash('sha256').update(`seal:${secret()}`).digest();
export async function sealCookie(name: string, value: string, maxAge: number) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', aes(), iv);
  const data = Buffer.concat([c.update(JSON.stringify({ v: value, exp: Date.now() + maxAge * 1000 })), c.final()]);
  (await cookies()).set(name, Buffer.concat([iv, c.getAuthTag(), data]).toString('base64url'), { ...options, maxAge });
}
export async function openCookie(name: string): Promise<string | null> {
  const raw = (await cookies()).get(name)?.value;
  if (!raw || !authReady()) return null;
  try {
    const b = Buffer.from(raw, 'base64url');
    const d = createDecipheriv('aes-256-gcm', aes(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    const o = JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString()) as { v: string; exp: number };
    return o.exp > Date.now() ? o.v : null;
  } catch { return null; }
}

/** Rejects cross-site writes in addition to SameSite cookies. */
export function sameOrigin(req: Request) {
  const origin = req.headers.get('origin');
  return !origin || new URL(origin).host === req.headers.get('host');
}
export const appUrl = (req: Request) => process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '') || new URL(req.url).origin;
export const newState = () => randomBytes(24).toString('base64url');
