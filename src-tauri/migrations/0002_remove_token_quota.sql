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
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL,
  CHECK (kind = 'server' OR (kind = 'token' AND renew = 'auto'))
);

INSERT INTO subscriptions_next (
  id, kind, name, context, expires_at, cycle, amount_cents, renew, charge_date, created_at, updated_at
)
SELECT
  id, kind, name, context, expires_at, cycle, amount_cents, renew, charge_date, created_at, updated_at
FROM subscriptions;

DROP TABLE subscriptions;
ALTER TABLE subscriptions_next RENAME TO subscriptions;
CREATE INDEX IF NOT EXISTS idx_subscriptions_expires_at ON subscriptions(expires_at);
