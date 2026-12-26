-- Up Migration
CREATE TABLE menu_option_groups (
  id BIGSERIAL PRIMARY KEY,
  menu_item_id BIGINT NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  is_required BOOLEAN NOT NULL DEFAULT FALSE,
  selection_type VARCHAR(20) NOT NULL DEFAULT 'single'
    CHECK (selection_type IN ('single', 'multiple')),
  min_selections INTEGER NOT NULL DEFAULT 0 CHECK (min_selections >= 0),
  max_selections INTEGER CHECK (max_selections IS NULL OR max_selections >= min_selections),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_menu_option_groups_item_sort
  ON menu_option_groups (menu_item_id, sort_order);

-- Down Migration
DROP TABLE IF EXISTS menu_option_groups;
