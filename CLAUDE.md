# CLAUDE.md — VANTAGE UAV

Guidance for Claude Code agents working in this repository.

## What this is
Open-source browser UAV flight simulator on real-world 3D maps.
- **Client**: buildless vanilla-JS ES modules in `public/` (no bundler, no framework). MapLibre GL basemap + Three.js drone overlay + deck.gl data layers, all from pinned CDN builds.
- **Backend**: Cloudflare Worker in `src/worker/` — REST API + `ArenaRoom` Durable Object (WebSocket multiplayer/racing rooms).
- **Database**: Cloudflare **D1** (SQLite). Schema in `migrations/`, content in `seeds/`.
- **Live**: https://uav.sostarko.me · repo: https://github.com/ivansostarko/vantage-uav

## Golden rules
1. **No build step.** The client must keep working as plain ES modules served statically. Never introduce a bundler, TypeScript compile step or npm client deps without being asked.
2. **D1 is the source of truth** for accounts, settings, stats, scores, race results. `localStorage` is only the guest/offline fallback (`public/js/storage.js`). Keep both write paths in sync (`public/js/api.js`).
3. **Schema changes = new migration file** (`migrations/000N_description.sql`). Never edit an applied migration. Reference content (drones/missions/tracks) changes go in `seeds/` and must stay idempotent (`INSERT OR REPLACE`).
4. **Auth is username+password only.** No email, no phone, no OAuth. PBKDF2 via WebCrypto (`src/worker/auth.js`), opaque session tokens in D1, HttpOnly cookie.
5. **Keep fallbacks alive**: `public/js/drones/catalog.js` must mirror `seeds/0001_content.sql` whenever fleet/missions/tracks change (offline mode depends on it).
6. After any JS change run `make check`. Before claiming a UI change works, load it (`make dev`, or any static server + mocked `/api`).
7. Design language is the **light theme** in `public/css/main.css` (Space Grotesk / Inter / JetBrains Mono, blue `#175CE5`, orange `#E8590C`). No dark-theme regressions, no new fonts.

## Commands
```bash
make setup            # npm install + env templates
make dev              # wrangler dev (local D1) → http://localhost:8787
make db-migrate       # apply migrations (local)   | db-migrate-remote for prod
make db-seed          # load seed data (local)     | db-seed-remote for prod
make db-reset         # drop + rebuild + reseed local DB
make check            # node --check every JS file
make deploy           # wrangler deploy → uav.sostarko.me
make deploy-full      # remote migrate + seed + deploy
```

## Map of the code
| Path | Purpose |
|---|---|
| `src/worker/index.js` | Router: `/api/*`, `/ws/arena/:room`, static assets |
| `src/worker/auth.js` | Register/login/logout/me, PBKDF2, sessions |
| `src/worker/api/*.js` | content · settings · stats · scores · races |
| `src/worker/multiplayer.js` | `ArenaRoom` DO — WebSocket hub (hibernation API) |
| `public/js/main.js` | Boot + game loop + Three.js overlay + camera |
| `public/js/map.js` | MapLibre, 3D buildings, sky, deck.gl layers, weather FX |
| `public/js/physics.js` | multirotor / heli / fixedwing / vtol dynamics |
| `public/js/controls.js` | keyboard / mouse / gamepad / gyro + key remapping |
| `public/js/modes/*.js` | freeflight · missions · dogfight · racing · multiplayer |
| `public/js/menu.js` | Operations menu, hangar, leaderboards |
| `public/js/settings.js` | Tabbed settings modal + controller SVG diagrams |
| `public/js/drones/models.js` | 12 procedural Three.js airframes |
| `public/js/audio.js` | Per-drone synth voices + SFX |
| `public/js/vr.js` | Experimental stereo split view |

## Conventions
- 2-space indent, single quotes, semicolons; JSDoc-style header comment per file.
- Client modules communicate via the tiny bus in `state.js` (`on`/`emit`) — no new global event systems.
- Worker responses always via `json()`/`err()` helpers in `src/worker/db.js`; SQL always parameterised through `one/all/run`.
- Skills with deeper context live in `.claude/skills/` (game client, D1, drone models). Read them before large changes.

## Testing expectations
- `make check` must pass (syntax across worker + client).
- For gameplay changes, verify in a real browser: map loads, all 12 drones mount, selected mode reaches its end state (mission complete / lap counted / wave spawned).
- For API changes, exercise the endpoint against local D1 (`make dev`, then `curl localhost:8787/api/...`).
