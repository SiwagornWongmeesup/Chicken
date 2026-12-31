const nodemailer = require("nodemailer");

function isSmtpConfigured() {
  return Boolean(
    process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
  );
}

function createTransporter() {
  const port = Number(process.env.SMTP_PORT) || 587;
  const secure = process.env.SMTP_SECURE === "true" || port === 465;

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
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

  const transporter = createTransporter();
  const from =
    process.env.SMTP_FROM || `Luckyahome Admin <${process.env.SMTP_USER}>`;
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
