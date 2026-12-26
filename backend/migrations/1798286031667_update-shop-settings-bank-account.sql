-- Up Migration
UPDATE shop_settings
SET
  bank_name = 'ธนาคารไทยพาณิชย์',
  bank_short_code = 'SCB',
  bank_account_number = '4240714968',
  bank_account_name = 'ศิวกร วงศ์มีทรัพย์',
  updated_at = NOW()
WHERE id = 1;

-- Down Migration
UPDATE shop_settings
SET
  bank_name = 'ธนาคารไทยพาณิชย์',
  bank_short_code = 'SCB',
  bank_account_number = '123-4567890',
  bank_account_name = 'น.ส. พจินท์ คงไชย',
  updated_at = NOW()
WHERE id = 1;
