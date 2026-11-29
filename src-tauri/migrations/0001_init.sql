CREATE TABLE IF NOT EXISTS subscriptions (
  id                 TEXT PRIMARY KEY NOT NULL,
  kind               TEXT NOT NULL CHECK (kind IN ('server', 'token')),
  name               TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 80),
  context            TEXT NOT NULL DEFAULT '' CHECK (length(context) <= 120),
  expires_at         TEXT NOT NULL,
  cycle              TEXT NOT NULL CHECK (cycle IN ('weekly', 'monthly', 'quarterly', 'semiannual', 'yearly')),
  amount_cents       INTEGER NOT NULL CHECK (typeof(amount_cents) = 'integer' AND amount_cents BETWEEN 0 AND 9007199254740991),
  renew              TEXT NOT NULL CHECK (renew IN ('manual', 'auto', 'off')),
  charge_date        TEXT,
  quota_total        INTEGER,
  quota_remaining    INTEGER,
  quota_reset_at     TEXT,
  quota_reset_period TEXT CHECK (quota_reset_period IN ('daily', 'weekly', 'monthly')),
  created_at         TEXT NOT NULL,
  updated_at         TEXT NOT NULL,
  CHECK (
    (kind = 'server' AND quota_total IS NULL AND quota_remaining IS NULL
                     AND quota_reset_at IS NULL AND quota_reset_period IS NULL)
    OR
    (kind = 'token' AND renew = 'auto'
                    AND typeof(quota_total) = 'integer' AND quota_total BETWEEN 1 AND 9007199254740991
                    AND typeof(quota_remaining) = 'integer' AND quota_remaining BETWEEN 0 AND quota_total
                    AND quota_reset_at IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_expires_at ON subscriptions(expires_at);
