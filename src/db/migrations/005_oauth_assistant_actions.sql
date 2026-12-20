-- OAuth 2.1 for MCP connectors (ChatGPT, Claude, Grok…): the user signs in to BoteSplit and grants the assistant app access.
CREATE TABLE oauth_clients(
  client_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  redirect_uris TEXT NOT NULL,            -- JSON array, matched exactly
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_used TEXT
);
-- One grant per (user, client): what the person allowed. auto_apply = changes proposed by the assistant are applied without confirmation.
CREATE TABLE oauth_grants(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id TEXT NOT NULL REFERENCES oauth_clients(client_id) ON DELETE CASCADE,
  auto_apply INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_used TEXT,
  UNIQUE(user_id, client_id)
);
CREATE TABLE oauth_codes(
  code_hash TEXT PRIMARY KEY,
  grant_id INTEGER NOT NULL REFERENCES oauth_grants(id) ON DELETE CASCADE,
  redirect_uri TEXT NOT NULL,
  code_challenge TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
-- Access tokens (1 h) and refresh tokens (30 d, rotated on every use; reusing an old one revokes the whole grant).
CREATE TABLE oauth_tokens(
  token_hash TEXT PRIMARY KEY,
  grant_id INTEGER NOT NULL REFERENCES oauth_grants(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN ('access','refresh')),
  used INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL
);
CREATE INDEX idx_oauth_tokens_grant ON oauth_tokens(grant_id);
-- Changes proposed by an assistant: a person confirms them in the app (or the grant applies them directly).
CREATE TABLE pending_actions(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  grant_id INTEGER REFERENCES oauth_grants(id) ON DELETE SET NULL,
  kind TEXT NOT NULL,
  payload TEXT NOT NULL,
  summary TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_pending_user ON pending_actions(user_id);
