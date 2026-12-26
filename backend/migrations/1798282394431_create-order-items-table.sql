-- Up Migration
CREATE TABLE order_items (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id BIGINT REFERENCES menu_items(id) ON DELETE SET NULL,
  item_name_snapshot VARCHAR(150) NOT NULL,
  unit_price_snapshot NUMERIC(10, 2) NOT NULL CHECK (unit_price_snapshot >= 0),
  options_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  item_note TEXT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  line_total NUMERIC(10, 2) NOT NULL CHECK (line_total >= 0)
);

CREATE INDEX idx_order_items_order_id
  ON order_items (order_id);

-- Down Migration
DROP TABLE IF EXISTS order_items;
