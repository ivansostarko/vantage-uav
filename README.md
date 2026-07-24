# VANTAGE UAV

**Real-world UAV operations platform in your browser.**
Fly twelve airframes — camera quads to MALE fixed-wings — over live 3D vector maps of real cities. Missions, race circuits with global leaderboards, dogfight waves and shared multiplayer airspace.

🌐 **Live**: https://uav.sostarko.me · 📦 **Repo**: https://github.com/ivansostarko/vantage-uav · ⚖️ MIT

> **Why "Vantage"?** A vantage point is the elevated position with the clearest view — exactly what a UAV gives you. It reads professional (fits a defence-adjacent portfolio), works worldwide, and pairs naturally with the `uav.` subdomain. Alternates considered: *SkyRange*, *AeroMesh*, *StratOS*.

## Features
- **Real 3D world** — MapLibre GL vector maps (OpenFreeMap, no API key) with extruded buildings, four sky states, six weather systems with wind, rain, snow and lightning.
- **12 airframes, 4 flight models** — quad/hexa/octocopters, FPV and racing frames, helicopter drones, fixed-wings with genuine stall behaviour, and a powered-lift VTOL that transitions between them. Each with its own procedural 3D model **and its own synthesized engine voice**.
- **Five operations** — Free Flight · Missions · **Racing** (timed gate circuits, D1 leaderboards, optional live rooms) · Dogfight · **Multiplayer** (shared city airspace via Durable Objects: live positions, chat, weapon events).
- **Accounts without the ceremony** — username + password, nothing else. Settings, stats, mission bests and race results sync to Cloudflare D1; guests keep everything in localStorage.
- **Serious cockpit options** — remappable keys with per-controller diagrams (keyboard, mouse, gamepad, gyroscope), FPV/chase cameras, experimental VR split view, and full map control (styles, custom style URL, buildings, labels).

## Stack
| Layer | Tech |
|---|---|
| Client | Vanilla ES modules (no build step) · MapLibre GL 5 · Three.js r158 · deck.gl 9 · WebAudio |
| Backend | Cloudflare Workers · Durable Objects (WebSocket hibernation) |
| Data | Cloudflare **D1** (SQLite) — migrations + idempotent seeds |
| Design | Light theme · Space Grotesk / Inter / JetBrains Mono |

## Quickstart
```bash
git clone https://github.com/ivansostarko/vantage-uav && cd vantage-uav
make setup            # deps + .env template
make db-create        # create D1 db → paste id into wrangler.toml + .env
make db-migrate       # schema (local)
make db-seed          # fleet, missions, tracks (local)
make dev              # → http://localhost:8787
```
`make` alone prints the full command menu. Production: see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — in short `make deploy-full`.

## Project layout
```
public/            buildless client (js/, css/, index.html)
  js/modes/        freeflight · missions · dogfight · racing · multiplayer
  js/drones/       procedural 3D models + offline catalog
src/worker/        Cloudflare Worker: router, auth, api/, ArenaRoom DO
migrations/ seeds/ D1 schema + content
scripts/ Makefile  automation (migrate, seed, reset, check, deploy)
docs/              ARCHITECTURE · API · DATABASE · MULTIPLAYER · CONTROLS · DEPLOYMENT · CONTRIBUTING
CLAUDE.md .claude/ first-class Claude Code agent support (guide + skills)
```

## Contributing
PRs welcome — see [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md). New tracks, missions, airframes and cities are deliberately one-seed-row-plus-mirror easy.

---
© 2026 Ivan Sostarko · MIT
