-- Communities: a container of groups (trips, friends, family…). A community has a base currency; each group has its own.
CREATE TABLE communities(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL DEFAULT 'EUR',
  owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
-- A person is one identity across all the groups of a community (a registered user, or a name without account).
CREATE TABLE community_people(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  community_id INTEGER NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member' CHECK(role IN ('owner','admin','member')),
  household_id INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX idx_people_user ON community_people(community_id, user_id) WHERE user_id IS NOT NULL;
-- Households: people who settle together (a couple, a family). One of them pays for all.
CREATE TABLE households(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER REFERENCES groups(id) ON DELETE CASCADE,
  community_id INTEGER REFERENCES communities(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT '',
  CHECK((group_id IS NULL) <> (community_id IS NULL))
);
ALTER TABLE groups ADD COLUMN community_id INTEGER REFERENCES communities(id) ON DELETE SET NULL;
ALTER TABLE members ADD COLUMN person_id INTEGER REFERENCES community_people(id) ON DELETE SET NULL;
ALTER TABLE members ADD COLUMN household_id INTEGER REFERENCES households(id) ON DELETE SET NULL;
CREATE INDEX idx_groups_community ON groups(community_id);
CREATE INDEX idx_members_person ON members(person_id);

-- Exchange rates to the community's base currency (entered by people; 1 unit of `currency` = `rate` base units)
CREATE TABLE community_rates(
  community_id INTEGER NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  currency TEXT NOT NULL,
  rate REAL NOT NULL CHECK(rate > 0),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY(community_id, currency)
);

-- Settlements recorded for the whole community (they only affect the community balance, never a single group's)
CREATE TABLE community_settlements(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  community_id INTEGER NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
  from_person INTEGER NOT NULL REFERENCES community_people(id),
  to_person INTEGER NOT NULL REFERENCES community_people(id),
  currency TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK(amount > 0),
  date TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- A payment can be split across several methods (3 in cash + 10 by Bizum + 3 by transfer)
CREATE TABLE settlement_parts(
  settlement_id INTEGER NOT NULL REFERENCES settlements(id) ON DELETE CASCADE,
  method TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK(amount > 0)
);
CREATE INDEX idx_sparts ON settlement_parts(settlement_id);
INSERT INTO settlement_parts(settlement_id, method, amount) SELECT id, method, amount FROM settlements;
CREATE TABLE community_settlement_parts(
  settlement_id INTEGER NOT NULL REFERENCES community_settlements(id) ON DELETE CASCADE,
  method TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK(amount > 0)
);
