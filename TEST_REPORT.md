# Test report

26 December 2026, Windows 11, Node 22.21, Chrome. Every row was run.

| Check | Status | Result |
| --- | --- | --- |
| `npm run typecheck` | Pass | No errors |
| `npm run lint` | Pass | No errors |
| `npm run test` | Pass | 85 of 85 |
| `npm run build` | Pass | 10 pages, 17 API routes |
| `npm run build:pages` | Pass | Static site tested under `/GITOPOLIS` |
| `npm run test:e2e` | Pass | 19 of 19 on the production build |
| Live GitHub, no token | Pass | Real activity for three public accounts, from the server and from the browser |

## The rule that had to hold

| | Contributions | Active days | Score | Level |
| --- | --- | --- | --- | --- |
| Developer A | 1,000 | 3 | 13.3 | 2 |
| Developer B | 1,000 | 197 | 89.4 | 8 |

A weekday-only developer reaches level 8 without a single weekend.

## Datasets

A to J are fixtures in `tests/fixtures.ts`: empty, one contribution, one a day, a hundred in three days, spread out, highly consistent, new account, leap year, extreme counts and several years. K to N are covered by mocked responses: API failure, rate limit, invalid name and empty history. All are synthetic.

## Problems found and fixed

| Problem | Fix |
| --- | --- |
| Grass glowed at night | Round the interpolated material kind in the shader |
| Server and browser built different sample data | A sort with a random comparator became a seeded shuffle |
| Without WebGL the page waited for ever | The flat city now reports ready |
| Buttons' class name clashed with a Tailwind utility | Renamed, and moved into the components layer |
| Theme change left stretched streaks | Buildings now sink into the ground as one piece |
| Legacy rings crossed in front of the city | Rebuilt as a gate behind it |
| Side panel covered the building card | Panels step aside for the selection |
| A cloud covered one compared city | Wider cloud clearance |

## Not verified

- **Exact calendar mode** was tested with mocked GraphQL answers. No token was available on the development machine. The deployment workflow uses it with GitHub's own token.
- **Google sign-in, one-press LinkedIn posting and Supabase** need accounts and keys that do not exist yet. Their guards are tested; the real services are not.
- **The recorded film** was not played back in full.
- **Real phones, Safari and Firefox.** Small screens were checked in Chrome's emulation.
- **Vercel.** The build is ready but has not been deployed there.
