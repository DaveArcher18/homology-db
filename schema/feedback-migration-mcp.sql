-- Wrangler D1 remote --file rejects explicit BEGIN/COMMIT statements; run these
-- statements in sequence on the single remote database.
CREATE TABLE usage_events_new (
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
INSERT INTO usage_events_new (id, channel, action, client_family, created_at)
  SELECT id, 'web_human', 'query_run', NULL, created_at FROM usage_events;
DROP TABLE usage_events;
ALTER TABLE usage_events_new RENAME TO usage_events;
