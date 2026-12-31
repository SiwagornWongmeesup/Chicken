-- Up Migration
DO $$
DECLARE
  v_menu_id BIGINT;
  v_group_id BIGINT;
  v_target_menu_ids BIGINT[] := ARRAY[1, 8, 10, 11, 12, 13, 14, 15, 16];
  v_free_sauces TEXT[] := ARRAY[
    'น้ำจิ้มไก่',
    'ซอสมะเขือเทศ',
    'ซอสพริก',
    'น้ำจิ้มลูกชิ้น'
  ];
  v_sauce TEXT;
  v_idx INTEGER;
BEGIN
  FOREACH v_menu_id IN ARRAY v_target_menu_ids LOOP
    IF EXISTS (SELECT 1 FROM menu_items WHERE id = v_menu_id)
       AND NOT EXISTS (
         SELECT 1
         FROM menu_option_groups
         WHERE menu_item_id = v_menu_id
           AND name = 'เลือกซอสฟรี'
       )
    THEN
      INSERT INTO menu_option_groups (
        menu_item_id,
        name,
        is_required,
        selection_type,
        min_selections,
        max_selections,
        sort_order
      )
      VALUES (
        v_menu_id,
        'เลือกซอสฟรี',
        FALSE,
        'single',
        0,
        1,
        3
      )
      RETURNING id INTO v_group_id;

      v_idx := 1;
      FOREACH v_sauce IN ARRAY v_free_sauces LOOP
        INSERT INTO menu_options (
          group_id,
          name,
          extra_price,
          allow_quantity,
          unit_label,
          is_exclusive,
          is_available,
          sort_order
        )
        VALUES (
          v_group_id,
          v_sauce,
          0,
          FALSE,
          NULL,
          FALSE,
          TRUE,
          v_idx
        );
        v_idx := v_idx + 1;
      END LOOP;
    END IF;
  END LOOP;
END $$;

SELECT setval(
  pg_get_serial_sequence('menu_option_groups', 'id'),
  (SELECT COALESCE(MAX(id), 1) FROM menu_option_groups)
);
SELECT setval(
  pg_get_serial_sequence('menu_options', 'id'),
  (SELECT COALESCE(MAX(id), 1) FROM menu_options)
);

-- Down Migration
DELETE FROM menu_option_groups
WHERE menu_item_id IN (1, 8, 10, 11, 12, 13, 14, 15, 16)
  AND name = 'เลือกซอสฟรี';
