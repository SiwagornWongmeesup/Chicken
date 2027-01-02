const nodemailer = require("nodemailer");

function resolveSmtpConfig() {
  const user = String(
    process.env.SMTP_USER || process.env.GMAIL_USER || ""
  ).trim();
  const rawPass =
    process.env.SMTP_PASS ||
    process.env.GMAIL_APP_PASSWORD ||
    process.env.GMAIL_PASS ||
    "";
  // Strip accidental spaces when users paste Google's 4x4 App Password (e.g. "abcd efgh ijkl mnop")
  const pass = process.env.SMTP_PASS
    ? String(rawPass).trim()
    : String(rawPass).replace(/\s+/g, "");
  const host = String(
    process.env.SMTP_HOST || (process.env.GMAIL_USER ? "smtp.gmail.com" : "")
  ).trim();
  const port = Number(process.env.SMTP_PORT) || 587;
  const secure = process.env.SMTP_SECURE === "true" || port === 465;
  const from =
    String(process.env.SMTP_FROM || "").trim() ||
    (user ? `Luckyahome Admin <${user}>` : "");

  return { host, port, secure, user, pass, from };
}

function isSmtpConfigured() {
  const { host, user, pass } = resolveSmtpConfig();
  return Boolean(host && user && pass);
}

function createTransporter(config) {
  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: {
      user: config.user,
      pass: config.pass,
    },
  });
}

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function sendPasswordResetOtpEmail({
  to,
  nickname,
  otp,
  expiresInMinutes = 10,
}) {
  if (!isSmtpConfigured()) {
    if (process.env.NODE_ENV === "production") {
      const err = new Error("ระบบส่งอีเมลยังไม่ได้ตั้งค่า กรุณาติดต่อผู้ดูแลระบบ");
      err.statusCode = 500;
      throw err;
    }

    console.log(
      `\n[DEV Email OTP] To: ${to} | OTP: ${otp} (หมดอายุภายใน ${expiresInMinutes} นาที)\n`
    );
    return { delivered: false, mode: "console" };
  }

  const smtpConfig = resolveSmtpConfig();
  const transporter = createTransporter(smtpConfig);
  const from = smtpConfig.from;
  const safeName = escapeHtml(nickname || "แอดมิน");

  await transporter.sendMail({
    from,
    to,
    subject: "รหัส OTP สำหรับรีเซ็ตรหัสผ่านแอดมิน — Luckyahome",
    text: [
      `สวัสดีคุณ ${nickname || "แอดมิน"}`,
      "",
      `รหัส OTP สำหรับตั้งรหัสผ่านใหม่ของคุณคือ: ${otp}`,
      `รหัสนี้มีอายุการใช้งาน ${expiresInMinutes} นาที และใช้ได้เพียงครั้งเดียว`,
      "",
      "หากคุณไม่ได้เป็นผู้ร้องขอ กรุณาเพิกเฉยอีเมลฉบับนี้",
    ].join("\n"),
    html: `
      <div style="font-family: 'Prompt', Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; background: #fff9f5; border: 1px solid #f4ebe6; border-radius: 16px; color: #1c1917;">
        <h2 style="margin: 0 0 8px; color: #c61b26; font-size: 20px;">Luckyahome — รีเซ็ตรหัสผ่านแอดมิน</h2>
        <p style="margin: 0 0 16px; font-size: 14px; color: #57534e;">สวัสดีคุณ ${safeName}</p>
        <p style="margin: 0 0 12px; font-size: 14px;">กรุณานำรหัส OTP 6 หลักด้านล่างไปกรอกเพื่อตั้งรหัสผ่านใหม่:</p>
        <div style="margin: 20px 0; padding: 16px; background: #ffffff; border: 2px dashed #c61b26; border-radius: 12px; text-align: center; font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #c61b26;">
          ${escapeHtml(otp)}
        </div>
        <p style="margin: 0 0 8px; font-size: 13px; color: #57534e;">
          รหัสนี้จะหมดอายุภายใน <strong>${expiresInMinutes} นาที</strong> และสามารถใช้งานได้เพียงครั้งเดียว
        </p>
        <p style="margin: 0; font-size: 12px; color: #78716c;">
          หากคุณไม่ได้เป็นผู้ร้องขอรีเซ็ตรหัสผ่าน กรุณาเพิกเฉยอีเมลฉบับนี้และห้ามส่งต่อรหัส OTP ให้ผู้อื่น
        </p>
      </div>
    `,
  });

  return { delivered: true, mode: "smtp" };
}

module.exports = {
  isSmtpConfigured,
  sendPasswordResetOtpEmail,
};
