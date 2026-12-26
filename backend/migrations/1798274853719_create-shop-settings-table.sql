-- Up Migration
CREATE TABLE shop_settings (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  shop_name VARCHAR(120) NOT NULL,
  tagline VARCHAR(200),
  hero_title VARCHAR(200),
  is_open BOOLEAN NOT NULL DEFAULT TRUE,
  bank_name VARCHAR(120),
  bank_short_code VARCHAR(20),
  bank_account_number VARCHAR(50),
  bank_account_name VARCHAR(120),
  delivery_fee NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO shop_settings (
  id,
  shop_name,
  tagline,
  hero_title,
  is_open,
  bank_name,
  bank_short_code,
  bank_account_number,
  bank_account_name,
  delivery_fee
) VALUES (
  1,
  'Luckyahome',
  'ข้าวไก่กรอบ & ของทอดทำสดใหม่',
  'ของอร่อยพร้อมเสิร์ฟ ทอดสดใหม่ตามคิว',
  TRUE,
  'ธนาคารไทยพาณิชย์',
  'SCB',
  '123-4567890',
  'น.ส. พจินท์ คงไชย',
  0
);

-- Down Migration
DROP TABLE IF EXISTS shop_settings;
