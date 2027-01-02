-- Up Migration
CREATE TABLE admin_push_subscriptions (
  id BIGSERIAL PRIMARY KEY,
  admin_id BIGINT NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent VARCHAR(300),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_admin_push_subscriptions_admin_id
  ON admin_push_subscriptions (admin_id);

-- Down Migration
DROP TABLE IF EXISTS admin_push_subscriptions;
