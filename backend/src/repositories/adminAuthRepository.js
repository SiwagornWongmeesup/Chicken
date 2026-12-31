const { pool } = require("../db");

async function findAdminByEmail(email) {
  const { rows } = await pool.query(
    `SELECT
       id,
       username,
       email,
       password_hash,
       nickname,
       created_at,
       updated_at
     FROM admins
     WHERE LOWER(email) = LOWER($1)
     LIMIT 1`,
    [email]
  );
  return rows[0] || null;
}

async function findAdminById(id) {
  const { rows } = await pool.query(
    `SELECT
       id,
       username,
       email,
       nickname,
       created_at,
       updated_at
     FROM admins
     WHERE id = $1
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function createAdmin({ username, email, passwordHash, nickname }) {
  const { rows } = await pool.query(
    `INSERT INTO admins (username, email, password_hash, nickname)
     VALUES ($1, $2, $3, $4)
     RETURNING id, username, email, nickname, created_at, updated_at`,
    [username, email, passwordHash, nickname]
  );
  return rows[0];
}

async function findLatestOtpByAdminId(adminId) {
  const { rows } = await pool.query(
    `SELECT
       id,
       admin_id,
       otp_hash,
       expires_at,
       attempts,
       used_at,
       created_at
     FROM admin_password_reset_otps
     WHERE admin_id = $1
     ORDER BY created_at DESC
     LIMIT 1`,
    [adminId]
  );
  return rows[0] || null;
}

async function findLatestActiveOtpByAdminId(adminId) {
  const { rows } = await pool.query(
    `SELECT
       id,
       admin_id,
       otp_hash,
       expires_at,
       attempts,
       used_at,
       created_at
     FROM admin_password_reset_otps
     WHERE admin_id = $1
       AND used_at IS NULL
       AND expires_at > NOW()
     ORDER BY created_at DESC
     LIMIT 1`,
    [adminId]
  );
  return rows[0] || null;
}

async function createPasswordResetOtp({ adminId, otpHash, expiresAt }) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    await client.query(
      `UPDATE admin_password_reset_otps
       SET used_at = NOW()
       WHERE admin_id = $1
         AND used_at IS NULL`,
      [adminId]
    );

    const { rows } = await client.query(
      `INSERT INTO admin_password_reset_otps (admin_id, otp_hash, expires_at)
       VALUES ($1, $2, $3)
       RETURNING id, admin_id, expires_at, created_at`,
      [adminId, otpHash, expiresAt]
    );

    await client.query("COMMIT");
    return rows[0];
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function incrementOtpAttempts(otpId) {
  const { rows } = await pool.query(
    `UPDATE admin_password_reset_otps
     SET attempts = attempts + 1
     WHERE id = $1
     RETURNING attempts`,
    [otpId]
  );
  return rows[0] ? Number(rows[0].attempts) : 0;
}

async function invalidateOtp(otpId) {
  await pool.query(
    `UPDATE admin_password_reset_otps
     SET used_at = NOW()
     WHERE id = $1
       AND used_at IS NULL`,
    [otpId]
  );
}

async function resetAdminPasswordWithOtp({ adminId, passwordHash }) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const { rows } = await client.query(
      `UPDATE admins
       SET password_hash = $1,
           updated_at = NOW()
       WHERE id = $2
       RETURNING id, username, email, nickname, created_at, updated_at`,
      [passwordHash, adminId]
    );

    await client.query(
      `UPDATE admin_password_reset_otps
       SET used_at = NOW()
       WHERE admin_id = $1
         AND used_at IS NULL`,
      [adminId]
    );

    await client.query("COMMIT");
    return rows[0] || null;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  findAdminByEmail,
  findAdminById,
  createAdmin,
  findLatestOtpByAdminId,
  findLatestActiveOtpByAdminId,
  createPasswordResetOtp,
  incrementOtpAttempts,
  invalidateOtp,
  resetAdminPasswordWithOtp,
};
