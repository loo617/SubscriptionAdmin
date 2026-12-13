CREATE TABLE subscriptions_next (
  id           TEXT PRIMARY KEY NOT NULL,
  kind         TEXT NOT NULL CHECK (kind IN ('server', 'token')),
  name         TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 80),
  context      TEXT NOT NULL DEFAULT '' CHECK (length(context) <= 120),
  expires_at   TEXT NOT NULL,
  cycle        TEXT NOT NULL CHECK (cycle IN ('weekly', 'monthly', 'quarterly', 'semiannual', 'yearly')),
  amount_cents INTEGER NOT NULL CHECK (typeof(amount_cents) = 'integer' AND amount_cents BETWEEN 0 AND 9007199254740991),
  renew        TEXT NOT NULL CHECK (renew IN ('manual', 'auto', 'off')),
  charge_date  TEXT,
  status       TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  archived_at  TEXT,
  mute_reminder INTEGER NOT NULL DEFAULT 0 CHECK (mute_reminder IN (0, 1)),
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL,
  CHECK (
    (status = 'active' AND archived_at IS NULL)
    OR
    (status = 'archived' AND archived_at IS NOT NULL)
  )
);

INSERT INTO subscriptions_next (
  id, kind, name, context, expires_at, cycle, amount_cents, renew, charge_date,
  status, archived_at, mute_reminder, created_at, updated_at
)
SELECT
  id, kind, name, context, expires_at, cycle, amount_cents, renew, charge_date,
  'active', NULL, 0, created_at, updated_at
FROM subscriptions;

DROP TABLE subscriptions;
ALTER TABLE subscriptions_next RENAME TO subscriptions;
CREATE INDEX IF NOT EXISTS idx_subscriptions_expires_at ON subscriptions(expires_at);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status, expires_at);

CREATE TABLE IF NOT EXISTS renewal_records (
  id                  TEXT PRIMARY KEY NOT NULL,
  subscription_id     TEXT NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  renewed_at          TEXT NOT NULL,
  previous_expires_at TEXT NOT NULL,
  next_expires_at     TEXT NOT NULL,
  amount_cents        INTEGER NOT NULL CHECK (typeof(amount_cents) = 'integer' AND amount_cents BETWEEN 0 AND 9007199254740991),
  note                TEXT NOT NULL DEFAULT '' CHECK (length(note) <= 120),
  created_at          TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_renewal_records_sub
  ON renewal_records(subscription_id, renewed_at DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS reminder_settings (
  id            INTEGER PRIMARY KEY CHECK (id = 1),
  enabled       INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0, 1)),
  lead_days     TEXT NOT NULL DEFAULT '[7,3,0]',
  reminder_time TEXT NOT NULL DEFAULT '09:00',
  updated_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reminder_logs (
  subscription_id TEXT NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  expires_at      TEXT NOT NULL,
  lead_days       INTEGER NOT NULL,
  sent_at         TEXT NOT NULL,
  PRIMARY KEY (subscription_id, expires_at, lead_days)
);
