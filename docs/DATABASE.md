# Database (Cloudflare D1)

Engine: D1 (SQLite). Binding `DB`, database `vantage_uav`.

## Lifecycle
```bash
make db-create           # once — paste the returned id into wrangler.toml + .env
make db-migrate          # apply migrations/*.sql to local D1
make db-seed             # load seeds/*.sql (idempotent)
make db-migrate-remote   # same against production
make db-seed-remote
make db-reset            # local: drop everything, re-migrate, re-seed
make db-shell Q="SELECT count(*) FROM users"
```
Migrations run in filename order; each new schema change is a new `migrations/000N_*.sql` — applied files are never edited. Seeds use `INSERT OR REPLACE` so `make deploy-full` can run them on every release.

## Tables
| Table | Purpose |
|---|---|
| `users` | id, unique `username` (NOCASE), `pass_hash` (`pbkdf2$iter$salt$hash`), callsign |
| `sessions` | opaque 64-hex `token` → user, `expires_at` |
| `pilot_stats` | lifetime aggregates: flights, flight_sec, distance_m, kills, crashes |
| `user_settings` | one JSON blob per user (sky, weather, controls, keybinds, map prefs, VR…) |
| `drones` / `missions` / `race_tracks` | seeded reference content; payloads as JSON columns |
| `scores` | dogfight scores + mission times (`mode`, `ref_id`, `value`) |
| `mission_progress` | per-user best time per mission (PK user+mission) |
| `race_results` | every finished race: `total_sec`, `best_lap`, indexed for leaderboards |

## Conventions
- All access through `one/all/run` helpers (`src/worker/db.js`) — parameterised, never string-built.
- Leaderboard queries are covered by `idx_scores_board` and `idx_race_board`.
- Guest players write the same shapes to `localStorage` (`public/js/storage.js`); D1 stays authoritative for signed-in pilots.
