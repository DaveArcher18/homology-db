-- Feedback store for the atlas. Separate from the canonical corpus database.
-- Contract: docs/adr/0013-feedback-store-api-and-widgets.md

CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  intent TEXT NOT NULL CHECK (intent IN ('correction','request','review','question')),
  message TEXT NOT NULL,
  name TEXT,
  email TEXT,
  page TEXT NOT NULL,
  space_id TEXT,
  slot TEXT,
  context TEXT,
  corpus_sha256 TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS thumbs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id TEXT NOT NULL,
  page TEXT NOT NULL,
  space_id TEXT,
  slot TEXT NOT NULL,
  context TEXT NOT NULL DEFAULT '',
  vote TEXT NOT NULL CHECK (vote IN ('up','down')),
  corpus_sha256 TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (client_id, page, slot, context)
);

CREATE TABLE IF NOT EXISTS usage_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event TEXT NOT NULL CHECK (event IN ('query_run')),
  created_at TEXT NOT NULL
);
