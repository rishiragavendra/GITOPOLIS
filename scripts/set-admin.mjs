// Sets up owner sign-in for the Observatory: npm run admin:passcode -- you@example.com
// Writes secrets to .env.local (ignored by git) and a salted PBKDF2 hash to lib/admin-hash.json for static hosting.
import { randomBytes, webcrypto } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const email = process.argv[2]?.trim().toLowerCase();
if (!/^\S+@\S+\.\S+$/.test(email ?? '')) { console.error('Usage: npm run admin:passcode -- you@example.com'); process.exit(1); }
const passcode = randomBytes(18).toString('base64url'), salt = randomBytes(16).toString('hex'), enc = new TextEncoder();
const key = await webcrypto.subtle.importKey('raw', enc.encode(`${email}:${passcode}`), 'PBKDF2', false, ['deriveBits']);
const bits = await webcrypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 310_000 }, key, 256);
writeFileSync('lib/admin-hash.json', JSON.stringify({ hash: `${salt}.${Buffer.from(bits).toString('hex')}` }) + '\n');

const file = '.env.local', old = existsSync(file) ? readFileSync(file, 'utf8') : '', keep = old.split(/\r?\n/).filter((l) => l && !/^(ADMIN_EMAILS|ADMIN_PASSCODE)=/.test(l));
if (!keep.some((l) => l.startsWith('AUTH_SECRET='))) keep.push(`AUTH_SECRET=${randomBytes(32).toString('base64url')}`);
writeFileSync(file, [...keep, `ADMIN_EMAILS=${email}`, `ADMIN_PASSCODE=${passcode}`].join('\n') + '\n');
console.log('Done. Your email and new passcode are in .env.local. Keep that file private.');
