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
  channel TEXT NOT NULL CHECK (channel IN ('mcp_agent', 'web_human')),
  action TEXT NOT NULL,
  client_family TEXT CHECK (
    client_family IS NULL OR client_family IN ('claude', 'chatgpt', 'other', 'unknown')
  ),
  created_at TEXT NOT NULL,
  CHECK (
    (channel = 'web_human' AND action = 'query_run' AND client_family IS NULL)
    OR
    (channel = 'mcp_agent'
      AND action IN (
        'resolve_subject', 'search_spaces', 'query_spaces', 'read_groups',
        'read_homotopy', 'read_ring', 'read_steenrod',
        'read_characteristic_classes', 'read_coverage', 'read_theorems',
        'read_trust_checks', 'list_families', 'expand_evidence'
      )
      AND client_family IS NOT NULL
      AND client_family IN ('claude', 'chatgpt', 'other', 'unknown'))
  )
);
