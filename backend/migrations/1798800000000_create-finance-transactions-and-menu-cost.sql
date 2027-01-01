-- Up Migration
CREATE TABLE finance_transactions (
  id BIGSERIAL PRIMARY KEY,
  transaction_date DATE NOT NULL,
  type VARCHAR(10) NOT NULL CHECK (type IN ('income', 'expense')),
  category VARCHAR(60) NOT NULL,
  title VARCHAR(200) NOT NULL,
  amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_finance_transactions_date_type
  ON finance_transactions (transaction_date, type);

ALTER TABLE menu_items
  ADD COLUMN IF NOT EXISTS cost_price NUMERIC(10, 2) NOT NULL DEFAULT 0
  CHECK (cost_price >= 0);

-- Down Migration
ALTER TABLE menu_items
  DROP COLUMN IF EXISTS cost_price;

DROP TABLE IF EXISTS finance_transactions;
