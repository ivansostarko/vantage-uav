---
name: cloudflare-d1
description: Working with the Workers backend and the D1 database — schema, migrations, seeds, auth model, API surface, Durable Object rooms. Read before touching src/worker, migrations or seeds.
---

# Workers + D1 backend

## Bindings (wrangler.toml)
- `DB` → D1 database `vantage_uav`
- `ARENA` → `ArenaRoom` Durable Object (multiplayer/racing rooms)
- `ASSETS` → static client from `public/` (`run_worker_first` only for `/api/*` and `/ws/*`)
- secret `AUTH_SECRET` (via `wrangler secret put`), var `SESSION_TTL_DAYS`

## Schema (migrations/0001_init.sql)
users · sessions · pilot_stats · user_settings (JSON blob) · drones · missions · race_tracks · scores · mission_progress · race_results. Content tables hold their payload as JSON (`spec_json`, `def_json`, `gates_json`) so seeds stay one-line-per-row.

## Rules
- New schema = new `migrations/000N_*.sql`; migrations run in filename order via `scripts/db-migrate.sh` (plain `wrangler d1 execute --file`). Never rewrite an applied one.
- Seeds are idempotent `INSERT OR REPLACE`; safe to run on every deploy (`make deploy-full`).
- All SQL is parameterised through `one/all/run` in `src/worker/db.js`. No string-built SQL.
- Fleet/mission/track edits: change the seed **and** the mirror in `public/js/drones/catalog.js`.

## Auth model
- PBKDF2-SHA-256, 120k iterations, WebCrypto; format `pbkdf2$iter$salt$hash`.
- Session: 64-hex token row in `sessions`, cookie `vantage_session` (HttpOnly, Secure, SameSite=Lax).
- `requireUser(request, env)` throws → handlers return 401. Guests get read-only public endpoints (leaderboards, content).

## API quick reference
See docs/API.md. Public: `/api/content`, `/api/scores/board`, `/api/races/board`, `/api/health`. Authed: settings (GET/PUT), stats (GET/POST delta), scores (POST), races (POST), `/api/scores/mine`.

## ArenaRoom DO
One instance per room name (`<city>` or `race:<trackId>`), WebSocket Hibernation API (`state.acceptWebSocket`, attachments for per-socket meta). Messages: `state` (8 Hz beacons, roster fan-out throttled to 120 ms), `chat`, `fire`, `hit`, `race`. Keep payloads tiny and validated; never trust client fields beyond clamped numbers/strings.

## Local workflow
`make db-migrate && make db-seed && make dev` → http://localhost:8787 (local D1 under `.wrangler/`). Inspect: `make db-shell Q="SELECT * FROM users"`.
