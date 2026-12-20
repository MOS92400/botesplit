-- Language preference (what the user picked: 'auto' follows the device) and the effective language (used for push/notifications)
ALTER TABLE users ADD COLUMN locale_pref TEXT NOT NULL DEFAULT 'auto';
ALTER TABLE users ADD COLUMN locale TEXT NOT NULL DEFAULT 'en';

-- How a settlement was paid (id from the payment-method catalogue or an admin-defined custom method)
ALTER TABLE settlements ADD COLUMN method TEXT NOT NULL DEFAULT 'cash';

-- Receipt (ticket) images, stored on disk under DATA_DIR/receipts and linked to a group
CREATE TABLE receipts(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  uploader_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  client_id TEXT,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX idx_receipts_client ON receipts(uploader_id, client_id) WHERE client_id IS NOT NULL;
ALTER TABLE expenses ADD COLUMN receipt_id INTEGER REFERENCES receipts(id) ON DELETE SET NULL;

-- Expense drafts: created by an AI assistant over MCP (or by receipt reading) and ALWAYS confirmed by a human in the app
CREATE TABLE expense_drafts(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source TEXT NOT NULL DEFAULT 'mcp',
  payload TEXT NOT NULL,
  receipt_id INTEGER REFERENCES receipts(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_drafts_user ON expense_drafts(user_id, group_id);

-- MCP token scope: 'read' (default) or 'read_drafts' (read + propose drafts that a human must confirm)
ALTER TABLE api_tokens ADD COLUMN scope TEXT NOT NULL DEFAULT 'read' CHECK(scope IN ('read','read_drafts'));
