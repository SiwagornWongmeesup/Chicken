-- Up Migration
ALTER TABLE shop_settings
  ADD COLUMN IF NOT EXISTS announcement_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS announcement_title VARCHAR(120),
  ADD COLUMN IF NOT EXISTS announcement_message TEXT,
  ADD COLUMN IF NOT EXISTS announcement_version INTEGER NOT NULL DEFAULT 1 CHECK (announcement_version >= 1),
  ADD COLUMN IF NOT EXISTS announcement_updated_at TIMESTAMPTZ;

-- Down Migration
ALTER TABLE shop_settings
  DROP COLUMN IF EXISTS announcement_updated_at,
  DROP COLUMN IF EXISTS announcement_version,
  DROP COLUMN IF EXISTS announcement_message,
  DROP COLUMN IF EXISTS announcement_title,
  DROP COLUMN IF EXISTS announcement_enabled;
