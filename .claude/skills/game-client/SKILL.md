---
name: game-client
description: How the VANTAGE UAV browser client is structured — boot flow, game loop, state, modes, map/overlay layering. Read before changing anything in public/js.
---

# VANTAGE UAV client

## Rendering stack (bottom → top)
1. `#map` — MapLibre GL basemap (OpenFreeMap vector tiles) + `vantage-3d-buildings` fill-extrusion layer.
2. deck.gl `MapboxOverlay` — trail, mission beacons, race gates, hostiles, multiplayer peers (`map.js:tickDeck`, throttled to 10 Hz).
3. `#drone-layer` — transparent Three.js canvas. The player drone sits at screen centre; the *map camera* moves, the model only tilts/yaws (`main.js:renderOverlay` + `syncCamera`).
4. `#fx` — 2D canvas rain/snow particles; `#flash` for lightning/damage.
5. `.hud` DOM overlay.

## Boot flow (`main.js:boot`)
initControls → initSettings → initAuthUI → loadContent (D1 `/api/content`, falls back to `drones/catalog.js`) → initMenu → initMap → initOverlay → initFX → trySilentLogin → menu or auth screen.

## Game loop
`requestAnimationFrame`, `dt` clamped to 50 ms: stepPhysics → mode tick → tickDeck → tickFX → tickEngine → updateHUD → syncCamera → renderOverlay. Flight ends when `G.crashed` is truthy; `endFlight()` posts a stats delta and shows the after-action dialog. `G.msnDone`/`G.raceDone` mark success (not a crash).

## State
- `S` — settings, persisted via `api.js:pushSettings` (D1 for pilots, localStorage always as cache).
- `G` — per-flight state, fully reset in `startFlight`.
- `CONTENT` — fleet/missions/tracks from D1.
- Event bus: `on('launch'|'authed'|'toggle-camera'|'toggle-pause'|'open-settings'|'content'|...)`.

## Adding a mode
1. `public/js/modes/<mode>.js` with `start<Mode>()` + `tick<Mode>(dt)`.
2. Register in `menu.js:OPS` and dispatch in `main.js` (startFlight + loop).
3. HUD objective line in `hud.js:updateHUD`.
4. deck.gl layers for its geometry in `map.js:tickDeck`.

## Physics types (`physics.js`)
`spec().type`: `multirotor` (tilt-proportional accel), `heli` (weaker lateral authority), `fixedwing` (airspeed/stall/bank-to-turn, no hover), `vtol` (blend by forward speed). Coordinates: metres offsets around city centre, converted with `map.js:offsetToLngLat`; 1° lat ≈ 111 320 m.

## Gotchas
- deck.gl `ColumnLayer` `radius` must be a plain number (accessor breaks the MapboxOverlay path).
- Never call `MAP.map.setStyle` directly — use `switchStyle()` so buildings/sky/labels re-attach.
- Every subsystem init is wrapped in try/catch in `boot()`; keep it that way so one CDN failure never blanks the app.
