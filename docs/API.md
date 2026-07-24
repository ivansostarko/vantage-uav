# HTTP API

Base URL: `https://uav.sostarko.me` (or `http://localhost:8787` under `make dev`).
All bodies are JSON. Sessions ride the `vantage_session` HttpOnly cookie.

## Auth
| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/api/auth/register` | `{username, password}` | username `[A-Za-z0-9_.-]{3,24}`, password ≥ 6. Sets cookie. |
| POST | `/api/auth/login` | `{username, password}` | Sets cookie. |
| POST | `/api/auth/logout` | — | Clears cookie + session row. |
| GET | `/api/auth/me` | — | `{user: {id, username, callsign} \| null}` |

## Content (public)
| GET | `/api/content` | → `{drones[], missions[], tracks[]}` — parsed seed data, `max-age=300`. |

## Settings (auth)
| GET | `/api/settings` | → `{settings}` (JSON blob or null) |
| PUT | `/api/settings` | `{settings}` ≤ 16 KB, upserts |

## Stats (auth)
| GET | `/api/stats` | → `{stats: {flights, flight_sec, distance_m, kills, crashes}}` |
| POST | `/api/stats` | delta with the same fields — server adds, clamped 0…1e7 |

## Scores
| GET | `/api/scores/board?mode=dogfight\|mission[&ref=missionId]` | public top-20 (missions ascending = fastest) |
| GET | `/api/scores/mine` | auth — personal mission bests + dogfight high score |
| POST | `/api/scores` | auth — `{mode, ref?, value}`; mission submissions also upsert `mission_progress` |

## Races
| GET | `/api/races/board?track=<id>` | public top-20 by `total_sec` |
| POST | `/api/races` | auth — `{track, total_sec, best_lap, drone}` |

## Misc
| GET | `/api/health` | `{ok, app, t}` |

## WebSocket
`GET /ws/arena/:room` (upgrade) — room = city key (`zagreb`, `tokyo`, …) or `race:<trackId>`.
See [MULTIPLAYER.md](MULTIPLAYER.md) for the message protocol.

Errors: `{"error": "message"}` with 4xx/5xx status.
