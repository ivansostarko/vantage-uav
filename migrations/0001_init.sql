-- ═══════════════════════════════════════════════════════════════
-- VANTAGE UAV · D1 schema · migration 0001
-- ═══════════════════════════════════════════════════════════════
PRAGMA foreign_keys = ON;

-- ── Accounts (username + password only, no email/phone) ─────────
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
  pass_hash     TEXT NOT NULL,           -- pbkdf2$iter$salt$hash (hex)
  callsign      TEXT,                    -- display name, defaults to username
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  last_login_at TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  token       TEXT PRIMARY KEY,          -- 64-hex random
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

-- ── Per-pilot aggregates ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS pilot_stats (
  user_id     INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  flights     INTEGER NOT NULL DEFAULT 0,
  flight_sec  REAL    NOT NULL DEFAULT 0,
  distance_m  REAL    NOT NULL DEFAULT 0,
  kills       INTEGER NOT NULL DEFAULT 0,
  crashes     INTEGER NOT NULL DEFAULT 0
);

-- ── Cloud-synced user settings (replaces localStorage) ──────────
CREATE TABLE IF NOT EXISTS user_settings (
  user_id     INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  json        TEXT NOT NULL DEFAULT '{}',     -- full settings blob incl. keybinds
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ── Reference content (seeded) ──────────────────────────────────
CREATE TABLE IF NOT EXISTS drones (
  id          TEXT PRIMARY KEY,          -- e.g. 'colibri'
  name        TEXT NOT NULL,
  class       TEXT NOT NULL,             -- civil|industrial|racing|military
  category    TEXT NOT NULL,             -- quadcopter|hexacopter|octocopter|fixed-wing|vtol|helicopter|fpv|racing
  sort        INTEGER NOT NULL DEFAULT 0,
  spec_json   TEXT NOT NULL              -- physics + description
);

CREATE TABLE IF NOT EXISTS missions (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  brief       TEXT NOT NULL,
  sort        INTEGER NOT NULL DEFAULT 0,
  def_json    TEXT NOT NULL              -- waypoints, rules, limits
);

CREATE TABLE IF NOT EXISTS race_tracks (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  city        TEXT NOT NULL,
  laps        INTEGER NOT NULL DEFAULT 3,
  sort        INTEGER NOT NULL DEFAULT 0,
  gates_json  TEXT NOT NULL              -- [[dx,dy,alt],...] metres from city centre
);

-- ── Results & leaderboards ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS scores (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode        TEXT NOT NULL,             -- dogfight|mission
  ref_id      TEXT,                      -- mission id when mode='mission'
  city        TEXT,
  drone_id    TEXT,
  value       REAL NOT NULL,             -- score (dogfight) or seconds (mission)
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_scores_board ON scores(mode, ref_id, value);

CREATE TABLE IF NOT EXISTS mission_progress (
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mission_id  TEXT NOT NULL,
  best_sec    REAL NOT NULL,
  updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, mission_id)
);

CREATE TABLE IF NOT EXISTS race_results (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  track_id    TEXT NOT NULL REFERENCES race_tracks(id) ON DELETE CASCADE,
  drone_id    TEXT,
  total_sec   REAL NOT NULL,
  best_lap    REAL NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_race_board ON race_results(track_id, total_sec);
