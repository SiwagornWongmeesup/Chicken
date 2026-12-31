-- Up Migration
ALTER TABLE admins
  ADD COLUMN email VARCHAR(255) UNIQUE;

CREATE UNIQUE INDEX idx_admins_email_lower
  ON admins (LOWER(email))
  WHERE email IS NOT NULL;

CREATE TABLE admin_password_reset_otps (
  id BIGSERIAL PRIMARY KEY,
  admin_id BIGINT NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
  otp_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  attempts SMALLINT NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_admin_reset_otps_admin_created
  ON admin_password_reset_otps (admin_id, created_at DESC);

-- Down Migration
DROP TABLE IF EXISTS admin_password_reset_otps;

DROP INDEX IF EXISTS idx_admins_email_lower;

ALTER TABLE admins
  DROP COLUMN IF EXISTS email;
