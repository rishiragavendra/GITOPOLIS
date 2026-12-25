# Architecture

## Data flow

```
username or URL ─ parseGitHubLogin ─ loadDataset
   server build:  /api/github/contributions ─ SwrCache ─ GraphQL calendar (token) or REST search (no token)
   static build:  snapshots/<login>.json, else REST search from the browser
Dataset ─ analyse() ─ score, civilization, achievements
Dataset + level + theme ─ generateWorld() in a worker ─ City (three.js) ─ Stage
```

`Dataset` (`types/index.ts`) is the only shape the interface knows. It carries its own `source` label and holds elapsed days only, so future dates cannot be mistaken for idle ones.

## Folders

| Path | Holds |
| --- | --- |
| `lib/calendar`, `lib/scoring` | Pure date, score, level, tier and achievement logic |
| `lib/github`, `lib/data` | GitHub clients, snapshots, synthetic data |
| `lib/server` | Cache, rate limit, sessions, LinkedIn, database |
| `engine/gen` | World generation. No three.js import, so it runs in a worker and in tests |
| `engine/themes` | One building grammar per theme |
| `engine/render` | Materials, sky, camera, stage, 2D fallback |
| `components`, `app` | Interface and routes |

## World generation

1. The seed is `login + year + generator version`. All randomness comes from a seeded generator.
2. `layout.ts` plans in flat plan space: twelve month districts, a river, five streets and a civic belt. One smooth warp bends the plan, so streets curve while neighbours stay neighbours. The warp fades to zero at the slab edge.
3. `ground.ts` lays the terrain as a lattice whose lines follow every zone border, then the river walls, the cut earth, bridges and the railway.
4. Each active day picks an archetype by tier and date. Height follows a capped logarithm.
5. `replayLevels` scores the year as it unfolds, so each landmark rises on the day its level was first reached.
6. Trees and props scatter from one random stream shared by both themes.
7. At level 11, earlier years become companion worlds.

## Score

Seven metrics from 0 to 100, weighted in `lib/scoring/score.ts`: active days 25, weekly rhythm 20, monthly stability 15, even spread 15, streaks 10, volume 10, momentum 5. A comeback adds up to 3. Levels also need active days, active months and, for Types II and III, sustained years. `lib/scoring/levels.ts` holds every threshold.

## Rendering

- All buildings, terrain and landmarks share one buffer and one material. The vertex shader raises each building from its day index, so playback and theme changes only move a number.
- Windows, seasons, snow, rain, paving and grass detail live in that one shader.
- Plants and furniture are instanced. Lamp light is a set of additive discs, not real lights.
- Only one full city is on the GPU: during a theme change the old one folds away and is disposed before the new one rises.
- Picking tests 366 boxes instead of the mesh.

## Two builds from one source

Server-only files end in `.api.ts`. The normal build registers that extension. The static build does not, so it contains no server code at all.

## Security boundaries

See [docs/security.md](docs/security.md).
