/** GitHub logins: 1–39 characters, alphanumeric or single inner hyphens. */
const LOGIN = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
const RESERVED = new Set(['about', 'apps', 'collections', 'customer-stories', 'enterprise', 'explore', 'features', 'issues', 'join', 'login', 'marketplace', 'new', 'notifications', 'orgs', 'organizations', 'pricing', 'pulls', 'search', 'settings', 'signup', 'site', 'sponsors', 'topics', 'trending', 'users']);

export const isValidLogin = (s: string) => LOGIN.test(s) && !RESERVED.has(s.toLowerCase());

/**
 * Accepts `name`, `@name`, `github.com/name` or a full profile URL, with
 * trailing slashes, paths or query strings. Only the login is ever kept: the
 * submitted URL itself is never requested.
 */
export function parseGitHubLogin(input: string): string | null {
  const raw = input.trim();
  if (!raw || raw.length > 300) return null;
  if (isValidLogin(raw.replace(/^@/, ''))) return raw.replace(/^@/, '');
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  if (host !== 'github.com' && host !== 'www.github.com') return null;
  if (url.username || url.password || url.port) return null;
  const parts = url.pathname.split('/').filter(Boolean);
  const login = parts[0] === 'orgs' || parts[0] === 'users' ? parts[1] : parts[0];
  return login && isValidLogin(login) ? login : null;
}
