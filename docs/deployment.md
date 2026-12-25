# Deployment

## GitHub Pages (automatic)

`.github/workflows/deploy.yml` runs on every push to `main` and once a day. It checks types, lint, unit tests and the production build, saves exact calendars for the names in `config/showcase.json`, builds the static site and publishes it to the `gh-pages` branch.

One-time setting: **Settings, Pages, Deploy from a branch, `gh-pages`, `/ (root)`**.

A static site has no server. So on Pages:

- Other people's cities come from GitHub's public search in the visitor's browser, limited to about ten requests a minute for each visitor.
- LinkedIn opens with the caption filled in, and the card downloads to attach. One-press posting needs a server.
- The observatory gate is cosmetic. See the security notes.

## Vercel (everything)

1. Open https://vercel.com/new and import this repository. The defaults are right: Next.js, `npm run build`.
2. Add `GITHUB_TOKEN`: a fine-grained token with no added permissions.
3. Set `NEXT_PUBLIC_APP_URL` to the final address, then redeploy.
4. For owner sign-in, copy `AUTH_SECRET`, `ADMIN_EMAILS` and `ADMIN_PASSCODE` from your `.env.local`.

API answers carry CDN cache headers (15 minutes fresh, a day stale). The in-memory cache is per instance and not durable.

### Google sign-in

Create an OAuth client of type "Web application" in Google Cloud. Add the redirect address `<site>/api/auth/google/callback`. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Only verified addresses in `ADMIN_EMAILS` become administrators.

### LinkedIn posting

Create an app at https://www.linkedin.com/developers/apps. Add the products "Sign In with LinkedIn using OpenID Connect" and "Share on LinkedIn". Add the redirect address `<site>/api/linkedin/callback`. Set `LINKEDIN_CLIENT_ID` and `LINKEDIN_CLIENT_SECRET`. LinkedIn retires API versions after about a year: raise `LINKEDIN_VERSION` when that happens.
