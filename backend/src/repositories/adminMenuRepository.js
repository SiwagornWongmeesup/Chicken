const { pool } = require("../db");

async function findAllCategories() {
  const { rows } = await pool.query(
    `SELECT
       id,
       name,
       sort_order,
       is_active,
       created_at,
       updated_at
     FROM categories
     ORDER BY sort_order ASC, id ASC`
  );
  return rows;
}

async function findCategoryById(id) {
  const { rows } = await pool.query(
    `SELECT
       id,
       name,
       sort_order,
       is_active,
       created_at,
       updated_at
     FROM categories
     WHERE id = $1
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function findCategoryByNameCaseInsensitive(name, excludeId = null) {
  const params = [name];
  let excludeClause = "";
  if (excludeId !== null) {
    params.push(excludeId);
    excludeClause = "AND id <> $2";
  }

  const { rows } = await pool.query(
    `SELECT id, name
     FROM categories
     WHERE LOWER(TRIM(name)) = LOWER(TRIM($1))
       ${excludeClause}
     LIMIT 1`,
    params
  );
  return rows[0] || null;
}

async function countMenuItemsByCategoryId(categoryId) {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS count
     FROM menu_items
     WHERE category_id = $1`,
    [categoryId]
  );
  return rows[0]?.count || 0;
}

async function getNextCategorySortOrder() {
  const { rows } = await pool.query(
    `SELECT COALESCE(MAX(sort_order), 0)::int + 1 AS next_sort_order
     FROM categories`
  );
  return rows[0]?.next_sort_order || 1;
}

async function createCategory({ name, sortOrder, isActive }) {
  const { rows } = await pool.query(
    `INSERT INTO categories (name, sort_order, is_active)
     VALUES ($1, $2, $3)
     RETURNING id, name, sort_order, is_active, created_at, updated_at`,
    [name, sortOrder, isActive]
  );
  return rows[0];
}

async function updateCategory(id, { name, sortOrder, isActive }) {
  const { rows } = await pool.query(
    `UPDATE categories
     SET
       name = $2,
       sort_order = $3,
       is_active = $4,
       updated_at = NOW()
     WHERE id = $1
     RETURNING id, name, sort_order, is_active, created_at, updated_at`,
    [id, name, sortOrder, isActive]
  );
  return rows[0] || null;
}

async function deleteCategory(id) {
  const { rows } = await pool.query(
    `DELETE FROM categories
     WHERE id = $1
     RETURNING id`,
    [id]
  );
  return rows[0] || null;
}

async function findAllMenuItems() {
  const { rows } = await pool.query(
    `SELECT
       id,
       category_id,
       name,
       description,
       price,
       image_url,
       badge,
       is_available,
       sort_order,
       created_at,
       updated_at
     FROM menu_items
     ORDER BY category_id ASC, sort_order ASC, id ASC`
  );
  return rows;
}

async function findMenuItemById(id) {
  const { rows } = await pool.query(
    `SELECT
       id,
       category_id,
       name,
       description,
       price,
       image_url,
       badge,
       is_available,
       sort_order,
       created_at,
       updated_at
     FROM menu_items
     WHERE id = $1
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function getNextMenuItemSortOrder(categoryId) {
  const { rows } = await pool.query(
    `SELECT COALESCE(MAX(sort_order), 0)::int + 1 AS next_sort_order
     FROM menu_items
     WHERE category_id = $1`,
    [categoryId]
  );
  return rows[0]?.next_sort_order || 1;
}

async function createMenuItem({
  categoryId,
  name,
  description,
  price,
  imageUrl,
  badge,
  isAvailable,
  sortOrder,
}) {
  const { rows } = await pool.query(
    `INSERT INTO menu_items (
       category_id,
       name,
       description,
       price,
       image_url,
       badge,
       is_available,
       sort_order
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING
       id,
       category_id,
       name,
       description,
       price,
       image_url,
       badge,
       is_available,
       sort_order,
       created_at,
       updated_at`,
    [
      categoryId,
      name,
      description,
      price,
      imageUrl,
      badge,
      isAvailable,
      sortOrder,
    ]
  );
  return rows[0];
}

async function updateMenuItem(
  id,
  { categoryId, name, description, price, imageUrl, badge, isAvailable, sortOrder }
) {
  const { rows } = await pool.query(
    `UPDATE menu_items
     SET
       category_id = $2,
       name = $3,
       description = $4,
       price = $5,
       image_url = $6,
       badge = $7,
       is_available = $8,
       sort_order = $9,
       updated_at = NOW()
     WHERE id = $1
     RETURNING
       id,
       category_id,
       name,
       description,
       price,
       image_url,
       badge,
       is_available,
       sort_order,
       created_at,
       updated_at`,
    [
      id,
      categoryId,
      name,
      description,
      price,
      imageUrl,
      badge,
      isAvailable,
      sortOrder,
    ]
  );
  return rows[0] || null;
}

async function updateMenuItemAvailability(id, isAvailable) {
  const { rows } = await pool.query(
    `UPDATE menu_items
     SET
       is_available = $2,
       updated_at = NOW()
     WHERE id = $1
     RETURNING
       id,
       category_id,
       name,
       description,
       price,
       image_url,
       badge,
       is_available,
       sort_order,
       created_at,
       updated_at`,
    [id, isAvailable]
  );
  return rows[0] || null;
}

async function deleteMenuItem(id) {
  const { rows } = await pool.query(
    `DELETE FROM menu_items
     WHERE id = $1
     RETURNING id, image_url`,
    [id]
  );
  return rows[0] || null;
}

async function findAllOptionGroups() {
  const { rows } = await pool.query(
    `SELECT
       id,
       menu_item_id,
       name,
       is_required,
       selection_type,
       min_selections,
       max_selections,
       sort_order,
       created_at,
       updated_at
     FROM menu_option_groups
     ORDER BY menu_item_id ASC, sort_order ASC, id ASC`
  );
  return rows;
}

async function findOptionGroupById(id) {
  const { rows } = await pool.query(
    `SELECT
       id,
       menu_item_id,
       name,
       is_required,
       selection_type,
       min_selections,
       max_selections,
       sort_order,
       created_at,
       updated_at
     FROM menu_option_groups
     WHERE id = $1
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function findOptionGroupsByIds(groupIds) {
  if (!groupIds.length) return [];

  const { rows } = await pool.query(
    `SELECT
       id,
       menu_item_id,
       name,
       is_required,
       selection_type,
       min_selections,
       max_selections,
       sort_order,
       created_at,
       updated_at
     FROM menu_option_groups
     WHERE id = ANY($1::bigint[])
     ORDER BY sort_order ASC, id ASC`,
    [groupIds]
  );
  return rows;
}

async function findOptionsByGroupIds(groupIds) {
  if (!groupIds.length) return [];

  const { rows } = await pool.query(
    `SELECT
       id,
       group_id,
       name,
       extra_price,
       allow_quantity,
       unit_label,
       is_exclusive,
       is_available,
       sort_order,
       created_at,
       updated_at
     FROM menu_options
     WHERE group_id = ANY($1::bigint[])
     ORDER BY group_id ASC, sort_order ASC, id ASC`,
    [groupIds]
  );
  return rows;
}

async function cloneOptionGroupsTransaction({
  targetMenuItemId,
  groupsWithOptions,
}) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const sortResult = await client.query(
      `SELECT COALESCE(MAX(sort_order), 0)::int AS max_sort_order
       FROM menu_option_groups
       WHERE menu_item_id = $1`,
      [targetMenuItemId]
    );
    let nextSortOrder = Number(sortResult.rows[0]?.max_sort_order || 0);

    const clonedResults = [];

    for (const entry of groupsWithOptions) {
      nextSortOrder += 1;
      const groupRes = await client.query(
        `INSERT INTO menu_option_groups (
           menu_item_id,
           name,
           is_required,
           selection_type,
           min_selections,
           max_selections,
           sort_order
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING
           id,
           menu_item_id,
           name,
           is_required,
           selection_type,
           min_selections,
           max_selections,
           sort_order,
           created_at,
           updated_at`,
        [
          targetMenuItemId,
          entry.group.name,
          Boolean(entry.group.is_required),
          entry.group.selection_type,
          Number(entry.group.min_selections),
          entry.group.max_selections === null ? null : Number(entry.group.max_selections),
          nextSortOrder,
        ]
      );

      const createdGroup = groupRes.rows[0];
      const createdOptions = [];

      if (entry.options.length > 0) {
        const valuesClauses = [];
        const params = [];

        for (const opt of entry.options) {
          const offset = params.length;
          params.push(
            createdGroup.id,
            opt.name,
            Number(opt.extra_price),
            Boolean(opt.allow_quantity),
            opt.unit_label || null,
            Boolean(opt.is_exclusive),
            Boolean(opt.is_available),
            Number(opt.sort_order)
          );
          valuesClauses.push(
            `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6}, $${offset + 7}, $${offset + 8})`
          );
        }

        const optRes = await client.query(
          `INSERT INTO menu_options (
             group_id,
             name,
             extra_price,
             allow_quantity,
             unit_label,
             is_exclusive,
             is_available,
             sort_order
           )
           VALUES ${valuesClauses.join(", ")}
           RETURNING
             id,
             group_id,
             name,
             extra_price,
             allow_quantity,
             unit_label,
             is_exclusive,
             is_available,
             sort_order,
             created_at,
             updated_at`,
          params
        );
        createdOptions.push(...optRes.rows);
      }

      clonedResults.push({
        groupRow: createdGroup,
        optionRows: createdOptions,
      });
    }

    await client.query("COMMIT");
    return clonedResults;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function getNextOptionGroupSortOrder(menuItemId) {
  const { rows } = await pool.query(
    `SELECT COALESCE(MAX(sort_order), 0)::int + 1 AS next_sort_order
     FROM menu_option_groups
     WHERE menu_item_id = $1`,
    [menuItemId]
  );
  return rows[0]?.next_sort_order || 1;
}

async function createOptionGroup({
  menuItemId,
  name,
  isRequired,
  selectionType,
  minSelections,
  maxSelections,
  sortOrder,
}) {
  const { rows } = await pool.query(
    `INSERT INTO menu_option_groups (
       menu_item_id,
       name,
       is_required,
       selection_type,
       min_selections,
       max_selections,
       sort_order
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING
       id,
       menu_item_id,
       name,
       is_required,
       selection_type,
       min_selections,
       max_selections,
       sort_order,
       created_at,
       updated_at`,
    [
      menuItemId,
      name,
      isRequired,
      selectionType,
      minSelections,
      maxSelections,
      sortOrder,
    ]
  );
  return rows[0];
}

async function updateOptionGroup(
  id,
  { name, isRequired, selectionType, minSelections, maxSelections, sortOrder }
) {
  const { rows } = await pool.query(
    `UPDATE menu_option_groups
     SET
       name = $2,
       is_required = $3,
       selection_type = $4,
       min_selections = $5,
       max_selections = $6,
       sort_order = $7,
       updated_at = NOW()
     WHERE id = $1
     RETURNING
       id,
       menu_item_id,
       name,
       is_required,
       selection_type,
       min_selections,
       max_selections,
       sort_order,
       created_at,
       updated_at`,
    [id, name, isRequired, selectionType, minSelections, maxSelections, sortOrder]
  );
  return rows[0] || null;
}

async function deleteOptionGroup(id) {
  const { rows } = await pool.query(
    `DELETE FROM menu_option_groups
     WHERE id = $1
     RETURNING id`,
    [id]
  );
  return rows[0] || null;
}

async function findAllOptions() {
  const { rows } = await pool.query(
    `SELECT
       id,
       group_id,
       name,
       extra_price,
       allow_quantity,
       unit_label,
       is_exclusive,
       is_available,
       sort_order,
       created_at,
       updated_at
     FROM menu_options
     ORDER BY group_id ASC, sort_order ASC, id ASC`
  );
  return rows;
}

async function findOptionById(id) {
  const { rows } = await pool.query(
    `SELECT
       id,
       group_id,
       name,
       extra_price,
       allow_quantity,
       unit_label,
       is_exclusive,
       is_available,
       sort_order,
       created_at,
       updated_at
     FROM menu_options
     WHERE id = $1
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function getNextOptionSortOrder(groupId) {
  const { rows } = await pool.query(
    `SELECT COALESCE(MAX(sort_order), 0)::int + 1 AS next_sort_order
     FROM menu_options
     WHERE group_id = $1`,
    [groupId]
  );
  return rows[0]?.next_sort_order || 1;
}

async function createOption({
  groupId,
  name,
  extraPrice,
  allowQuantity,
  unitLabel,
  isExclusive,
  isAvailable,
  sortOrder,
}) {
  const { rows } = await pool.query(
    `INSERT INTO menu_options (
       group_id,
       name,
       extra_price,
       allow_quantity,
       unit_label,
       is_exclusive,
       is_available,
       sort_order
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING
       id,
       group_id,
       name,
       extra_price,
       allow_quantity,
       unit_label,
       is_exclusive,
       is_available,
       sort_order,
       created_at,
       updated_at`,
    [
      groupId,
      name,
      extraPrice,
      allowQuantity,
      unitLabel,
      isExclusive,
      isAvailable,
      sortOrder,
    ]
  );
  return rows[0];
}

async function updateOption(
  id,
  {
    name,
    extraPrice,
    allowQuantity,
    unitLabel,
    isExclusive,
    isAvailable,
    sortOrder,
  }
) {
  const { rows } = await pool.query(
    `UPDATE menu_options
     SET
       name = $2,
       extra_price = $3,
       allow_quantity = $4,
       unit_label = $5,
       is_exclusive = $6,
       is_available = $7,
       sort_order = $8,
       updated_at = NOW()
     WHERE id = $1
     RETURNING
       id,
       group_id,
       name,
       extra_price,
       allow_quantity,
       unit_label,
       is_exclusive,
       is_available,
       sort_order,
       created_at,
       updated_at`,
    [
      id,
      name,
      extraPrice,
      allowQuantity,
      unitLabel,
      isExclusive,
      isAvailable,
      sortOrder,
    ]
  );
  return rows[0] || null;
}

async function updateOptionAvailability(id, isAvailable) {
  const { rows } = await pool.query(
    `UPDATE menu_options
     SET
       is_available = $2,
       updated_at = NOW()
     WHERE id = $1
     RETURNING
       id,
       group_id,
       name,
       extra_price,
       allow_quantity,
       unit_label,
       is_exclusive,
       is_available,
       sort_order,
       created_at,
       updated_at`,
    [id, isAvailable]
  );
  return rows[0] || null;
}

async function deleteOption(id) {
  const { rows } = await pool.query(
    `DELETE FROM menu_options
     WHERE id = $1
     RETURNING id`,
    [id]
  );
  return rows[0] || null;
}

module.exports = {
  findAllCategories,
  findCategoryById,
  findCategoryByNameCaseInsensitive,
  countMenuItemsByCategoryId,
  getNextCategorySortOrder,
  createCategory,
  updateCategory,
  deleteCategory,
  findAllMenuItems,
  findMenuItemById,
  getNextMenuItemSortOrder,
  createMenuItem,
  updateMenuItem,
  updateMenuItemAvailability,
  deleteMenuItem,
  findAllOptionGroups,
  findOptionGroupById,
  findOptionGroupsByIds,
  findOptionsByGroupIds,
  cloneOptionGroupsTransaction,
  getNextOptionGroupSortOrder,
  createOptionGroup,
  updateOptionGroup,
  deleteOptionGroup,
  findAllOptions,
  findOptionById,
  getNextOptionSortOrder,
  createOption,
  updateOption,
  updateOptionAvailability,
  deleteOption,
};
