-- Up Migration
CREATE TABLE orders (
  id BIGSERIAL PRIMARY KEY,
  order_date DATE NOT NULL,
  queue_number INTEGER NOT NULL CHECK (queue_number > 0),
  tracking_token UUID NOT NULL UNIQUE,
  customer_name VARCHAR(120) NOT NULL,
  customer_phone VARCHAR(30) NOT NULL,
  delivery_address TEXT NOT NULL,
  customer_note TEXT,
  subtotal_amount NUMERIC(10, 2) NOT NULL CHECK (subtotal_amount >= 0),
  delivery_fee NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
  total_amount NUMERIC(10, 2) NOT NULL CHECK (total_amount >= 0),
  slip_image_url TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'preparing', 'ready', 'delivering', 'completed', 'cancelled')),
  cancel_reason TEXT,
  line_notified_at TIMESTAMPTZ,
  preparing_at TIMESTAMPTZ,
  ready_at TIMESTAMPTZ,
  delivering_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  review_rating SMALLINT CHECK (review_rating IS NULL OR review_rating BETWEEN 1 AND 5),
  review_comment TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (order_date, queue_number)
);

CREATE INDEX idx_orders_date_status_queue
  ON orders (order_date, status, queue_number);

-- Down Migration
DROP TABLE IF EXISTS orders;
