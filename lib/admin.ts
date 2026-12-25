import stored from './admin-hash.json';
import { STATIC } from './site';

export interface AdminState { email: string | null; admin: boolean; methods: { google: boolean; passcode: boolean } }
const hash: string = stored.hash, KEY = 'gitopolis:admin';
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

export async function adminHash(email: string, passcode: string, salt: string) {
  const enc = new TextEncoder(), key = await crypto.subtle.importKey('raw', enc.encode(`${email.trim().toLowerCase()}:${passcode.trim()}`), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 310_000 }, key, 256));
}
/**
 * With a server, sign-in is a real, signed session. Static hosting has no
 * server, so there the check only hides the page from view. That is acceptable
 * because the Observatory holds synthetic previews and nothing private.
 */
export async function readAdmin(): Promise<AdminState> {
  if (STATIC) { const ok = !!hash && localStorage.getItem(KEY) === hash; return { email: null, admin: ok, methods: { google: false, passcode: !!hash } }; }
  return (await fetch('/api/auth/session', { cache: 'no-store' })).json();
}
export async function signIn(email: string, passcode: string): Promise<string | null> {
  if (STATIC) { const [salt, want] = hash.split('.'); if (want && (await adminHash(email, passcode, salt)) === want) { localStorage.setItem(KEY, hash); return null; } return 'That email and passcode do not match an administrator.'; }
  const r = await fetch('/api/auth/passcode', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim(), passcode: passcode.trim() }) });
  return r.ok ? null : (((await r.json().catch(() => null)) as { error?: { message?: string } } | null)?.error?.message ?? 'Sign-in failed. Try again.');
}
export async function signOut() { if (STATIC) localStorage.removeItem(KEY); else await fetch('/api/auth/session', { method: 'DELETE' }); }
