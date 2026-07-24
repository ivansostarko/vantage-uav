# Multiplayer & live racing

Realtime runs on a **Durable Object per room** (`ArenaRoom`, `src/worker/multiplayer.js`)
using the WebSocket Hibernation API — idle rooms cost nothing.

## Rooms
- `/ws/arena/<city>` — open arena for that city (Multiplayer operation).
- `/ws/arena/race:<trackId>` — live race room (Racing operation with “Live room” enabled).

Identity: the Worker resolves the session cookie and forwards `{id, callsign}` to the DO;
guests get `GUEST-###` callsigns.

## Protocol (JSON)
**client → server**
| t | payload | rate |
|---|---|---|
| `state` | `p:[lng,lat], alt, hdg, spd, drone` | ~8 Hz |
| `chat` | `text` (≤200 chars) | user |
| `fire` | — | on trigger |
| `hit` | `target` (peer id) | on claim |
| `race` | `phase: gate\|lap\|finish, gate, lap, time` | on event |

**server → client**
`welcome {id, peers}` · `join/leave {id, callsign}` · `peers {list}` (roster fan-out, ≥120 ms apart) ·
`chat` · `fire` · `hit` · `race` (relays with sender identity).

## Client behaviour (`public/js/modes/multiplayer.js`)
- Beacons position at 8 Hz; renders peers as green deck.gl markers with callsign tags.
- Chat: bottom-left panel, Enter to send.
- `hit` targeting you applies light damage; `race … finish` announces rival results mid-race.

## Design notes
- Server relays and clamps; it does not simulate. Cheat-resistance is bounded — acceptable for a friendly arena, documented for contributors.
- Keep `state` payloads minimal; anything added multiplies × pilots × 8 Hz.
