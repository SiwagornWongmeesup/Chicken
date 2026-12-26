-- Up Migration
CREATE TABLE menu_options (
  id BIGSERIAL PRIMARY KEY,
  group_id BIGINT NOT NULL REFERENCES menu_option_groups(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  extra_price NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (extra_price >= 0),
  allow_quantity BOOLEAN NOT NULL DEFAULT FALSE,
  unit_label VARCHAR(30),
  is_exclusive BOOLEAN NOT NULL DEFAULT FALSE,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_menu_options_group_sort
  ON menu_options (group_id, sort_order);

-- Down Migration
DROP TABLE IF EXISTS menu_options;
