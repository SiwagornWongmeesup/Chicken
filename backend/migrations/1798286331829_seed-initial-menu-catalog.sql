-- Up Migration
INSERT INTO categories (id, name, sort_order, is_active) VALUES
  (1, 'ของทอด', 1, TRUE),
  (2, 'ชุดของทอด', 2, TRUE),
  (3, 'เมนูข้าวไก่กรอบ', 3, TRUE);

INSERT INTO menu_items (id, category_id, name, description, price, image_url, badge, is_available, sort_order) VALUES
  -- หมวด 1: ของทอด (11 เมนู)
  (1, 1, 'เฟรนช์ฟรายส์', 'เฟรนช์ฟรายส์ทอดกรอบใหม่ทุกออเดอร์ เลือกแบบปกติหรือคิวบ์(เต๋า) และผงเขย่าได้', 49, '/images/menu/fries.svg', NULL, TRUE, 1),
  (2, 1, 'เฟรนช์ฟรายส์ราดซอสเยิ้ม', 'เฟรนช์ฟรายส์ทอดกรอบราดซอสเยิ้มฉ่ำๆ เลือกซอสฟรีได้ 1–2 ซอส', 59, '/images/menu/fries-sauce.svg', 'ขายดี', TRUE, 2),
  (3, 1, 'เฟรนช์ฟรายส์ปูอัดราดซอสเยิ้ม', 'เฟรนช์ฟรายส์ท็อปปูอัดแน่นๆ ราดซอสเยิ้ม เลือกซอสฟรีได้ 1–2 ซอส', 69, '/images/menu/fries-sauce.svg', NULL, TRUE, 3),
  (4, 1, 'เฟรนช์ฟรายส์เบค่อนราดซอสเยิ้ม', 'เฟรนช์ฟรายส์ท็อปเบค่อนหอมกรอบ ราดซอสเยิ้ม เลือกซอสฟรีได้ 1–2 ซอส', 69, '/images/menu/fries-sauce.svg', NULL, TRUE, 4),
  (5, 1, 'เฟรนช์ฟรายส์ไข่กุ้งราดซอสเยิ้ม', 'เฟรนช์ฟรายส์ท็อปไข่กุ้งกรุบกรอบ ราดซอสเยิ้ม เลือกซอสฟรีได้ 1–2 ซอส', 69, '/images/menu/fries-sauce.svg', NULL, TRUE, 5),
  (6, 1, 'เฟรนช์ฟรายส์ชีสยืดราดซอสเยิ้ม', 'เฟรนช์ฟรายส์ท็อปชีสยืดจุใจ ราดซอสเยิ้ม เลือกซอสฟรีได้ 1–2 ซอส', 69, '/images/menu/fries-sauce.svg', 'ยอดฮิต', TRUE, 6),
  (7, 1, 'เฟรนช์ฟรายส์ไก่กรอบราดซอสเยิ้ม', 'เฟรนช์ฟรายส์คู่ไก่กรอบชิ้นโต ราดซอสเยิ้ม เลือกซอสฟรีได้ 1–2 ซอส', 79, '/images/menu/fries-sauce.svg', 'แนะนำ', TRUE, 7),
  (8, 1, 'โดนัทกุ้ง (4 ชิ้น)', 'โดนัทกุ้งทอดกรอบสีทอง 4 ชิ้น เนื้อกุ้งเด้ง เลือกผงเขย่าได้', 59, '/images/menu/shrimp-donut.svg', NULL, TRUE, 8),
  (9, 1, 'ไก่ป๊อปราดซอส', 'ไก่ป๊อปทอดกรอบชิ้นพอดีคำ ราดซอสเยิ้ม เลือกซอสฟรีได้ 1–2 ซอส', 59, '/images/menu/crispy-chicken.svg', NULL, TRUE, 9),
  (10, 1, 'นักเก็ต (6 ชิ้น)', 'นักเก็ตเนื้อไก่กรอบนอกนุ่มใน 6 ชิ้น เลือกผงเขย่าได้', 49, '/images/menu/nuggets.svg', NULL, TRUE, 10),
  (11, 1, 'ไก่ป๊อป', 'ไก่ป๊อปทอดกรอบร้อนๆ หอมเครื่องเทศ เลือกผงเขย่าได้ 1–2 ผง', 49, '/images/menu/crispy-chicken.svg', NULL, TRUE, 11),

  -- หมวด 2: ชุดของทอด (5 เมนู)
  (12, 2, 'ชุดกรอบคู่ใจ (เฟรนช์ฟรายส์ + นักเก็ต + ไก่ป๊อป)', 'รวม 3 ของทอดยอดฮิต เฟรนช์ฟรายส์ นักเก็ต และไก่ป๊อป ในกล่องเดียว', 69, '/images/menu/hero-combo.svg', 'คุ้มสุด', TRUE, 1),
  (13, 2, 'ชุดกรอบคู่ใจ (เฟรนช์ฟรายส์ + ไก่ป๊อป)', 'จับคู่เฟรนช์ฟรายส์กรอบและไก่ป๊อปเน้นๆ เลือกแบบฟรายส์และผงเขย่าได้', 69, '/images/menu/hero-combo.svg', NULL, TRUE, 2),
  (14, 2, 'ชุดคู่ไก่กรอบ (นักเก็ต + ไก่ป๊อป)', 'สายไก่ล้วน จัดเต็มนักเก็ตคู่ไก่ป๊อปทอดกรอบ เลือกผงเขย่าได้', 69, '/images/menu/nuggets.svg', NULL, TRUE, 3),
  (15, 2, 'ชุดกรอบคู่ (เฟรนช์ฟรายส์ + นักเก็ต)', 'เฟรนช์ฟรายส์ทอดกรอบคู่กับนักเก็ตไก่ เลือกแบบฟรายส์และผงเขย่าได้', 69, '/images/menu/fries.svg', NULL, TRUE, 4),
  (16, 2, 'ชุดรวมร้าน (เฟรนช์ฟรายส์ + ไก่ป๊อป + นักเก็ต + โดนัทกุ้ง + ไก่กรอบ)', 'เซตใหญ่จัดเต็มครบ 5 อย่างของร้าน อิ่มคุ้มแชร์กันได้หลายคน', 129, '/images/menu/hero-combo.svg', 'จัดเต็ม', TRUE, 5),

  -- หมวด 3: เมนูข้าวไก่กรอบ (6 เมนู)
  (17, 3, 'ข้าวไก่กรอบธรรมดา', 'ข้าวหอมมะลิร้อนๆ เสิร์ฟคู่ไก่ทอดกรอบนอกนุ่มในสูตรเฉพาะของร้าน', 50, '/images/menu/crispy-chicken-rice.svg', NULL, TRUE, 1),
  (18, 3, 'ข้าวไก่กรอบเขย่า (1–2 ผง)', 'ข้าวไก่กรอบคลุกผงเขย่าเข้มข้น เลือกผงเขย่าได้ 1–2 รสชาติ', 55, '/images/menu/crispy-chicken-rice.svg', 'ขายดี', TRUE, 2),
  (19, 3, 'ข้าวไก่กรอบกะเพรา', 'ไก่ทอดกรอบผัดซอสกะเพราหอมใบกะเพราแท้ เผ็ดกำลังดี ราดข้าวสวยร้อนๆ', 60, '/images/menu/crispy-chicken-rice.svg', NULL, TRUE, 3),
  (20, 3, 'ข้าวยำแซ่บไก่กรอบ', 'ไก่กรอบคลุกน้ำยำแซ่บจี๊ด ข้าวคั่ว หอมแดง และมะนาวสด เสิร์ฟคู่ข้าวสวย', 60, '/images/menu/spicy-chicken-rice.svg', 'แนะนำ', TRUE, 4),
  (21, 3, 'ข้าวไก่กรอบราดซอส (1 ซอส)', 'ข้าวไก่กรอบราดซอสฉ่ำๆ เลือกซอสราดได้ 1 ซอสตามชอบ', 60, '/images/menu/crispy-chicken-rice.svg', NULL, TRUE, 5),
  (22, 3, 'ข้าวไก่กรอบราดซอส (2 ซอส)', 'ข้าวไก่กรอบราดซอสจัดเต็ม 2 รสชาติในจานเดียว เลือกซอสได้สูงสุด 2 ซอส', 70, '/images/menu/crispy-chicken-rice.svg', NULL, TRUE, 6);

-- Build Add-on Option Groups & Options matching Luckyahome rules
DO $$
DECLARE
  v_menu RECORD;
  v_group_id BIGINT;
  v_powder_flavors TEXT[] := ARRAY[
    'บาบีคิว', 'ต้มยำ', 'ฮอตสไปซี่', 'ปาปริก้า', 'ลาบ',
    'วิ้งค์แซ่บ', 'หม่าล่า', 'ชีส', 'โนริสาหร่าย'
  ];
  v_sauce_flavors TEXT[] := ARRAY[
    'เทอริยากิ', 'เกาหลี', 'กระเทียม', 'ทงคัตสึ', 'มะเขือเทศ',
    'หม่าล่า', 'ชีสดิป', 'บาบีคิว', 'ซาวครีม', 'มายองเนส'
  ];
  v_flavor TEXT;
  v_idx INTEGER;
BEGIN
  FOR v_menu IN
    SELECT id, category_id FROM menu_items WHERE id BETWEEN 1 AND 22 ORDER BY id
  LOOP
    -- 1. เลือกแบบเฟรนช์ฟรายส์
    IF v_menu.id IN (1, 2, 3, 4, 5, 6, 7, 12, 13, 15, 16) THEN
      INSERT INTO menu_option_groups
        (menu_item_id, name, is_required, selection_type, min_selections, max_selections, sort_order)
      VALUES
        (v_menu.id, 'เลือกแบบเฟรนช์ฟรายส์', TRUE, 'single', 1, 1, 1)
      RETURNING id INTO v_group_id;

      INSERT INTO menu_options (group_id, name, extra_price, allow_quantity, unit_label, is_exclusive, is_available, sort_order) VALUES
        (v_group_id, 'ปกติ', 0, FALSE, NULL, FALSE, TRUE, 1),
        (v_group_id, 'คิวบ์ (เต๋า)', 0, FALSE, NULL, FALSE, TRUE, 2);
    END IF;

    -- 2. เลือกผงเขย่า (1-2 รส; หมวดของทอด/ชุดของทอดมี "ไม่เขย่า" แบบ exclusive)
    IF v_menu.id BETWEEN 1 AND 16 OR v_menu.id = 18 THEN
      INSERT INTO menu_option_groups
        (menu_item_id, name, is_required, selection_type, min_selections, max_selections, sort_order)
      VALUES
        (v_menu.id, 'เลือกผงเขย่า', TRUE, 'multiple', 1, 2, 2)
      RETURNING id INTO v_group_id;

      v_idx := 1;
      IF v_menu.id BETWEEN 1 AND 16 THEN
        INSERT INTO menu_options (group_id, name, extra_price, allow_quantity, unit_label, is_exclusive, is_available, sort_order)
        VALUES (v_group_id, 'ไม่เขย่า', 0, FALSE, NULL, TRUE, TRUE, v_idx);
        v_idx := v_idx + 1;
      END IF;

      FOREACH v_flavor IN ARRAY v_powder_flavors LOOP
        INSERT INTO menu_options (group_id, name, extra_price, allow_quantity, unit_label, is_exclusive, is_available, sort_order)
        VALUES (v_group_id, v_flavor, 0, FALSE, NULL, FALSE, TRUE, v_idx);
        v_idx := v_idx + 1;
      END LOOP;
    END IF;

    -- 3. เลือกซอสราดฟรี (1 ซอส หรือ 1-2 ซอส)
    IF v_menu.id = 21 THEN
      INSERT INTO menu_option_groups
        (menu_item_id, name, is_required, selection_type, min_selections, max_selections, sort_order)
      VALUES
        (v_menu.id, 'เลือกซอสราดฟรี', TRUE, 'single', 1, 1, 3)
      RETURNING id INTO v_group_id;

      v_idx := 1;
      FOREACH v_flavor IN ARRAY v_sauce_flavors LOOP
        INSERT INTO menu_options (group_id, name, extra_price, allow_quantity, unit_label, is_exclusive, is_available, sort_order)
        VALUES (v_group_id, v_flavor, 0, FALSE, NULL, FALSE, TRUE, v_idx);
        v_idx := v_idx + 1;
      END LOOP;
    ELSIF v_menu.id IN (2, 3, 4, 5, 6, 7, 9, 22) THEN
      INSERT INTO menu_option_groups
        (menu_item_id, name, is_required, selection_type, min_selections, max_selections, sort_order)
      VALUES
        (v_menu.id, 'เลือกซอสราดฟรี (1–2 ซอส)', TRUE, 'multiple', 1, 2, 3)
      RETURNING id INTO v_group_id;

      v_idx := 1;
      FOREACH v_flavor IN ARRAY v_sauce_flavors LOOP
        INSERT INTO menu_options (group_id, name, extra_price, allow_quantity, unit_label, is_exclusive, is_available, sort_order)
        VALUES (v_group_id, v_flavor, 0, FALSE, NULL, FALSE, TRUE, v_idx);
        v_idx := v_idx + 1;
      END LOOP;
    END IF;

    -- 4. ซื้อซอสเพิ่ม (กระปุกละ 10฿) — เฉพาะหมวดของทอด (1) และชุดของทอด (2)
    IF v_menu.category_id IN (1, 2) THEN
      INSERT INTO menu_option_groups
        (menu_item_id, name, is_required, selection_type, min_selections, max_selections, sort_order)
      VALUES
        (v_menu.id, 'ซื้อซอสเพิ่ม (กระปุกละ 10฿)', FALSE, 'multiple', 0, NULL, 4)
      RETURNING id INTO v_group_id;

      v_idx := 1;
      FOREACH v_flavor IN ARRAY v_sauce_flavors LOOP
        INSERT INTO menu_options (group_id, name, extra_price, allow_quantity, unit_label, is_exclusive, is_available, sort_order)
        VALUES (v_group_id, v_flavor, 10, TRUE, NULL, FALSE, TRUE, v_idx);
        v_idx := v_idx + 1;
      END LOOP;
    END IF;

    -- 5. เพิ่มท็อปปิ้ง — ทุกเมนู
    INSERT INTO menu_option_groups
      (menu_item_id, name, is_required, selection_type, min_selections, max_selections, sort_order)
    VALUES
      (v_menu.id, 'เพิ่มท็อปปิ้ง', FALSE, 'multiple', 0, NULL, 5)
    RETURNING id INTO v_group_id;

    INSERT INTO menu_options (group_id, name, extra_price, allow_quantity, unit_label, is_exclusive, is_available, sort_order) VALUES
      (v_group_id, 'ข้าว', 5, TRUE, NULL, FALSE, TRUE, 1),
      (v_group_id, 'ซอส', 10, TRUE, NULL, FALSE, TRUE, 2),
      (v_group_id, 'ไข่ข้น', 10, TRUE, 'ฟอง', FALSE, TRUE, 3),
      (v_group_id, 'ปูอัด', 20, TRUE, NULL, FALSE, TRUE, 4),
      (v_group_id, 'เบค่อน', 20, TRUE, NULL, FALSE, TRUE, 5),
      (v_group_id, 'ชีสยืด', 20, TRUE, NULL, FALSE, TRUE, 6),
      (v_group_id, 'ไข่กุ้ง', 20, TRUE, NULL, FALSE, TRUE, 7),
      (v_group_id, 'ไก่กรอบ', 25, TRUE, NULL, FALSE, TRUE, 8);
  END LOOP;
END $$;

-- Sync BIGSERIAL sequences so future Admin inserts never collide with seeded IDs
SELECT setval(pg_get_serial_sequence('categories', 'id'), (SELECT COALESCE(MAX(id), 1) FROM categories));
SELECT setval(pg_get_serial_sequence('menu_items', 'id'), (SELECT COALESCE(MAX(id), 1) FROM menu_items));
SELECT setval(pg_get_serial_sequence('menu_option_groups', 'id'), (SELECT COALESCE(MAX(id), 1) FROM menu_option_groups));
SELECT setval(pg_get_serial_sequence('menu_options', 'id'), (SELECT COALESCE(MAX(id), 1) FROM menu_options));

-- Down Migration
DELETE FROM menu_items WHERE id BETWEEN 1 AND 22;
DELETE FROM categories WHERE id BETWEEN 1 AND 3;
