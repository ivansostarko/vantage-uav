# Architecture

```
┌────────────────────────── Browser ──────────────────────────┐
│  public/  (buildless ES modules, no framework)              │
│  MapLibre GL basemap ▸ deck.gl data layers ▸ Three.js drone │
│  overlay ▸ 2D FX canvas ▸ DOM HUD                           │
└───────────────┬───────────────────────────┬─────────────────┘
                │ HTTPS /api/*              │ WSS /ws/arena/:room
┌───────────────▼───────────────┐ ┌─────────▼─────────────────┐
│  Cloudflare Worker            │ │  ArenaRoom Durable Object │
│  src/worker/index.js router   │ │  WebSocket hub per room   │
│  auth · content · settings    │ │  presence · chat · fire   │
│  stats · scores · races       │ │  race events (hibernation)│
└───────────────┬───────────────┘ └───────────────────────────┘
                │ SQL
        ┌───────▼────────┐
        │ Cloudflare D1  │  users, sessions, pilot_stats,
        │ (SQLite)       │  user_settings, drones, missions,
        └────────────────┘  race_tracks, scores, race_results
```

## Client
- **Buildless by design** — `public/` is served as-is by Workers Assets. ES modules + three pinned CDN libraries (MapLibre 5.6, Three r158, deck.gl 9.0.36). No bundler, no transpile.
- **Layering** — the map camera *is* the flight camera: the drone model stays at screen centre on a transparent Three.js canvas while `map.jumpTo` flies the world underneath. deck.gl renders geo-anchored gameplay geometry (waypoints, gates, hostiles, peers).
- **Resilience** — every subsystem boots inside try/catch; if D1 content or a CDN is unreachable the game degrades (fallback catalog, localStorage persistence) instead of blanking.

## Backend
- One Worker script routes `/api/*`, upgrades `/ws/arena/:room` to the room's Durable Object, and serves the client for everything else (`run_worker_first` limited to API/WS paths so assets hit Cloudflare's cache).
- Durable Objects give each arena strong-consistency socket fan-out with zero idle cost (hibernation API).

## Data
- D1 is authoritative for accounts, settings, stats and leaderboards; reference content (fleet/missions/tracks) is seeded and served through `/api/content` with a 5-minute cache.
- Guests never touch D1 — their progress lives in `localStorage` with the same shapes, so signing up later is non-destructive.

## VR note
The experimental split view renders the Three.js overlay per-eye (viewport/scissor) over a monoscopic basemap. True WebXR presentation of the map itself is out of scope for the current basemap engine.
