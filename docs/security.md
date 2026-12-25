# Security

- **Input.** Only a login matching GitHub's rules is kept from what a visitor types. Submitted URLs are never requested.
- **Upstream.** Data requests go to `api.github.com` only, with timeouts, limited retries and rate-limit handling.
- **Secrets.** Tokens are read on the server and never sent to the browser. The static build contains no server code. `.env*` files are ignored by git.
- **Sessions.** HMAC-signed, HTTP-only, SameSite cookies for seven days. Administrator rights are looked up again on every request. OAuth uses a sealed state cookie. The LinkedIn token lives in an encrypted cookie for at most one hour.
- **Writes** check the Origin header, limit body size and validate with Zod.
- **Headers.** CSP, nosniff, frame denial, referrer and permissions policies, HSTS.
- **Logs** hold the route and error type only.
- **Database** is optional, has row-level security and no public policies.

## Known limits

- The CSP allows inline scripts, because Next.js needs them for static pages.
- Rate limits and caches are per server instance. Use the host's firewall for hard limits.
- On GitHub Pages the observatory is hidden, not protected: the check runs in the browser against a salted PBKDF2 hash of a random passcode. It guards synthetic previews and nothing private. With a server, the check is real.
- No external audit has been done.
