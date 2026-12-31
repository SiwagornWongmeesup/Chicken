const crypto = require("crypto");
const { promisify } = require("util");
const adminAuthRepository = require("../repositories/adminAuthRepository");
const emailService = require("./emailService");

const scryptAsync = promisify(crypto.scrypt);

const SESSION_COOKIE_NAME = "luckyahome_admin_session";
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days
const OTP_TTL_MINUTES = 10;
const OTP_RESEND_COOLDOWN_SECONDS = 60;
const OTP_MAX_ATTEMPTS = 5;
const SCRYPT_KEY_LENGTH = 64;

const GENERIC_OTP_SENT_MESSAGE =
  "หากอีเมลนี้อยู่ในระบบ เราได้ส่งรหัส OTP 6 หลักไปยังอีเมลของคุณแล้ว กรุณาตรวจสอบกล่องจดหมาย";

let warnedMissingSecret = false;

function createHttpError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function getAuthSecret() {
  const configured = process.env.ADMIN_AUTH_SECRET;
  if (configured && configured.trim().length >= 16) {
    return configured.trim();
  }

  if (process.env.NODE_ENV === "production") {
    throw createHttpError(
      "ยังไม่ได้ตั้งค่า ADMIN_AUTH_SECRET สำหรับระบบยืนยันตัวตน",
      500
    );
  }

  if (!warnedMissingSecret) {
    warnedMissingSecret = true;
    console.warn(
      "[Auth Warning] ADMIN_AUTH_SECRET is not set (or < 16 chars). Using local dev fallback secret."
    );
  }
  return "luckyahome-local-dev-auth-secret-change-in-prod";
}

function mapAdminResponse(row) {
  return {
    id: Number(row.id),
    username: row.username,
    email: row.email || null,
    nickname: row.nickname,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function getPasswordVersion(updatedAt) {
  if (!updatedAt) return 0;
  return Math.floor(new Date(updatedAt).getTime() / 1000);
}

async function hashSecret(plainValue) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = await scryptAsync(plainValue, salt, SCRYPT_KEY_LENGTH);
  return `scrypt$${salt}$${derivedKey.toString("hex")}`;
}

async function verifySecret(plainValue, storedHash) {
  if (typeof storedHash !== "string") return false;
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;

  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const expectedBuffer = Buffer.from(expectedHex, "hex");
  const derivedBuffer = await scryptAsync(plainValue, salt, expectedBuffer.length);
  if (derivedBuffer.length !== expectedBuffer.length) return false;

  return crypto.timingSafeEqual(derivedBuffer, expectedBuffer);
}

function createSessionToken(adminRow) {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload = {
    sub: Number(adminRow.id),
    iat: nowSec,
    exp: nowSec + SESSION_TTL_SECONDS,
    pwdVer: getPasswordVersion(adminRow.updated_at),
  };

  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const signature = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encodedPayload)
    .digest("base64url");

  return `${encodedPayload}.${signature}`;
}

function verifySessionToken(token) {
  if (typeof token !== "string") return null;
  const dotIndex = token.indexOf(".");
  if (dotIndex <= 0 || dotIndex !== token.lastIndexOf(".")) return null;

  const encodedPayload = token.slice(0, dotIndex);
  const providedSig = token.slice(dotIndex + 1);
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encodedPayload)
    .digest("base64url");

  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8")
    );
    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload?.sub || !payload?.exp || payload.exp <= nowSec) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

async function login({ email, password }) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const adminRow = await adminAuthRepository.findAdminByEmail(normalizedEmail);

  if (!adminRow) {
    throw createHttpError("อีเมลหรือรหัสผ่านไม่ถูกต้อง", 401);
  }

  const isPasswordValid = await verifySecret(password, adminRow.password_hash);
  if (!isPasswordValid) {
    throw createHttpError("อีเมลหรือรหัสผ่านไม่ถูกต้อง", 401);
  }

  const token = createSessionToken(adminRow);
  return {
    admin: mapAdminResponse(adminRow),
    token,
  };
}

async function authenticateSessionToken(token) {
  const payload = verifySessionToken(token);
  if (!payload) {
    return null;
  }

  const adminRow = await adminAuthRepository.findAdminById(payload.sub);
  if (!adminRow) {
    return null;
  }

  const currentPwdVer = getPasswordVersion(adminRow.updated_at);
  if (Number(payload.pwdVer) !== currentPwdVer) {
    return null;
  }

  return mapAdminResponse(adminRow);
}

async function requestPasswordResetOtp({ email }) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const adminRow = await adminAuthRepository.findAdminByEmail(normalizedEmail);

  if (!adminRow) {
    return {
      message: GENERIC_OTP_SENT_MESSAGE,
      cooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
    };
  }

  const latestOtp = await adminAuthRepository.findLatestOtpByAdminId(adminRow.id);
  if (latestOtp?.created_at) {
    const elapsedSeconds = Math.floor(
      (Date.now() - new Date(latestOtp.created_at).getTime()) / 1000
    );
    if (elapsedSeconds < OTP_RESEND_COOLDOWN_SECONDS) {
      const waitSeconds = Math.max(1, OTP_RESEND_COOLDOWN_SECONDS - elapsedSeconds);
      throw createHttpError(
        `กรุณารอ ${waitSeconds} วินาทีก่อนขอรหัส OTP ใหม่อีกครั้ง`,
        429
      );
    }
  }

  const otp = String(crypto.randomInt(100000, 1000000));
  const otpHash = await hashSecret(otp);
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

  const createdOtp = await adminAuthRepository.createPasswordResetOtp({
    adminId: adminRow.id,
    otpHash,
    expiresAt,
  });

  try {
    await emailService.sendPasswordResetOtpEmail({
      to: adminRow.email,
      nickname: adminRow.nickname,
      otp,
      expiresInMinutes: OTP_TTL_MINUTES,
    });
  } catch (err) {
    await adminAuthRepository.invalidateOtp(createdOtp.id);
    throw err;
  }

  return {
    message: GENERIC_OTP_SENT_MESSAGE,
    cooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
  };
}

async function resetPasswordWithOtp({ email, otp, newPassword }) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const normalizedOtp = String(otp || "").trim();

  const adminRow = await adminAuthRepository.findAdminByEmail(normalizedEmail);
  if (!adminRow) {
    throw createHttpError("รหัส OTP ไม่ถูกต้องหรือหมดอายุแล้ว", 400);
  }

  const activeOtp = await adminAuthRepository.findLatestActiveOtpByAdminId(
    adminRow.id
  );
  if (!activeOtp) {
    throw createHttpError("รหัส OTP ไม่ถูกต้องหรือหมดอายุแล้ว", 400);
  }

  if (Number(activeOtp.attempts) >= OTP_MAX_ATTEMPTS) {
    await adminAuthRepository.invalidateOtp(activeOtp.id);
    throw createHttpError(
      "กรอกรหัส OTP ผิดเกินจำนวนครั้งที่กำหนด กรุณาขอรหัส OTP ใหม่",
      400
    );
  }

  const isOtpValid = await verifySecret(normalizedOtp, activeOtp.otp_hash);
  if (!isOtpValid) {
    const updatedAttempts = await adminAuthRepository.incrementOtpAttempts(
      activeOtp.id
    );
    if (updatedAttempts >= OTP_MAX_ATTEMPTS) {
      await adminAuthRepository.invalidateOtp(activeOtp.id);
      throw createHttpError(
        "กรอกรหัส OTP ผิดเกินจำนวนครั้งที่กำหนด กรุณาขอรหัส OTP ใหม่",
        400
      );
    }

    const remaining = OTP_MAX_ATTEMPTS - updatedAttempts;
    throw createHttpError(
      `รหัส OTP ไม่ถูกต้อง (ลองได้อีก ${remaining} ครั้ง)`,
      400
    );
  }

  const newPasswordHash = await hashSecret(newPassword);
  await adminAuthRepository.resetAdminPasswordWithOtp({
    adminId: adminRow.id,
    passwordHash: newPasswordHash,
  });

  return {
    message: "ตั้งรหัสผ่านใหม่เรียบร้อยแล้ว กรุณาเข้าสู่ระบบด้วยรหัสผ่านใหม่",
  };
}

async function createAdminAccount({ username, email, nickname, password }) {
  const normalizedUsername = String(username || "").trim();
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const normalizedNickname = String(nickname || "").trim();

  if (!normalizedUsername || normalizedUsername.length < 3) {
    throw createHttpError("ชื่อผู้ใช้ต้องมีอย่างน้อย 3 ตัวอักษร", 400);
  }
  if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw createHttpError("กรุณากรอกรูปแบบอีเมลที่ถูกต้อง", 400);
  }
  if (!normalizedNickname) {
    throw createHttpError("กรุณากรอกชื่อเล่นแอดมิน", 400);
  }
  if (typeof password !== "string" || password.length < 8) {
    throw createHttpError("รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร", 400);
  }

  const passwordHash = await hashSecret(password);
  try {
    const created = await adminAuthRepository.createAdmin({
      username: normalizedUsername,
      email: normalizedEmail,
      passwordHash,
      nickname: normalizedNickname,
    });
    return mapAdminResponse(created);
  } catch (err) {
    if (err?.code === "23505") {
      throw createHttpError("ชื่อผู้ใช้หรืออีเมลนี้มีอยู่ในระบบแล้ว", 409);
    }
    throw err;
  }
}

module.exports = {
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  OTP_RESEND_COOLDOWN_SECONDS,
  hashSecret,
  verifySecret,
  login,
  authenticateSessionToken,
  requestPasswordResetOtp,
  resetPasswordWithOtp,
  createAdminAccount,
};
