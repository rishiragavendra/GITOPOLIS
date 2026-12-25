# Gitopolis

**Every commit builds your world. Every day shapes your civilization.**

Gitopolis turns a year of GitHub into a 3D city you can walk through. Each date owns a plot. What you contributed that day decides what stands on it. Steady weeks raise everything around it: bridges, a railway, research, clean energy and, in time, floating worlds.

![Terra](docs/screenshots/city-terra.jpg)
![Sakura](docs/screenshots/city-sakura.jpg)

Live site: https://rishiragavendra.github.io/GITOPOLIS/

## Run it on Windows

Double-click `run.bat`. It checks Node.js, installs packages the first time, starts the app and opens your browser. `run.bat build` makes a production build.

On any system with Node.js 20.9 or newer:

```
npm install
npm run dev
```

No keys are needed. Type a username and you get real public activity.

## What is inside

- **Two worlds, one history.** Terra (timber, glass, living trees) and Sakura (sweeping roofs, paper light, blossom) have separate building grammars, materials, plants, landmarks and skies. Dates, streets and levels never move when you switch.
- **Twelve levels, Type 0 to Type III.** Volume is 10 of 100 points. The other 90 reward consistency. 1,000 contributions in three days reach level 2. The same 1,000 over 197 days reach level 8.
- **Explorer.** Orbit, still, map, street, first-person walk, flyover and guided tour. Day and night, weather, four seasons, a building inspector and a 30-second replay of the year from real dates.
- **Laboratory, comparison, achievements and methodology** pages.
- **Sharing.** Cards painted from the live 3D view, a recorded film, CSV and JSON, LinkedIn, X, WhatsApp, Facebook, Reddit, Telegram, Threads and the system share sheet.
- **Observatory.** The owner can step into any civilization in either world.

## Where the data comes from

| Setup | Source | What you get |
| --- | --- | --- |
| No token | GitHub REST search | Public commits, pull requests and issues for each day. Can be smaller than the profile graph. |
| `GITHUB_TOKEN` set | GitHub GraphQL | The exact contribution calendar, plus every earlier year. Needed for Types II and III. |
| GitHub Pages | Daily snapshot, then search | Exact calendars for names in `config/showcase.json`; search for everyone else. |

The interface always names its source. Synthetic cities are always labelled.

## Settings

Copy `.env.example` to `.env.local`. Every value is optional.

| Variable | Purpose |
| --- | --- |
| `GITHUB_TOKEN` | Exact calendars. A [fine-grained token](https://github.com/settings/personal-access-tokens/new) with no added permissions is enough. |
| `NEXT_PUBLIC_APP_URL` | Public address, for sign-in redirects and link previews. |
| `AUTH_SECRET`, `ADMIN_EMAILS`, `ADMIN_PASSCODE` | Owner sign-in at `/observatory`. `npm run admin:passcode -- you@example.com` fills them in. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | "Continue with Google" at `/observatory`. |
| `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` | One-press LinkedIn posting with the card attached. |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Optional share records. Run `supabase/migrations` first. |

## Commands

| Command | Does |
| --- | --- |
| `npm run dev`, `npm run build`, `npm run start` | Develop, build, serve |
| `npm run lint`, `npm run typecheck`, `npm run test` | Checks |
| `npm run test:e2e` | Browser tests against a production build (run `npm run build` first; uses installed Chrome) |
| `npm run build:pages` | Static site in `out/` |

Deployment: [docs/deployment.md](docs/deployment.md). Design: [ARCHITECTURE.md](ARCHITECTURE.md). Tests: [TEST_REPORT.md](TEST_REPORT.md). Security: [docs/security.md](docs/security.md). Performance: [docs/performance.md](docs/performance.md).

The score is a game about habits. It does not measure skill, productivity or worth.
