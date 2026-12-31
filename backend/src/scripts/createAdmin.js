require("dotenv/config");
const readline = require("readline");
const { pool } = require("../db");
const adminAuthService = require("../services/adminAuthService");

function askQuestion(rl, promptText) {
  return new Promise((resolve) => {
    rl.question(promptText, (answer) => resolve(answer));
  });
}

function askHiddenPassword(promptText) {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    const stdout = process.stdout;

    if (!stdin.isTTY) {
      const rl = readline.createInterface({ input: stdin, output: stdout });
      rl.question(promptText, (answer) => {
        rl.close();
        resolve(answer);
      });
      return;
    }

    stdout.write(promptText);
    let value = "";

    const cleanup = () => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener("data", onData);
    };

    const onData = (chunk) => {
      const str = chunk.toString("utf8");
      for (const ch of str) {
        if (ch === "\r" || ch === "\n") {
          cleanup();
          stdout.write("\n");
          resolve(value);
          return;
        }
        if (ch === "\u0003") {
          cleanup();
          stdout.write("\n");
          reject(new Error("ยกเลิกการสร้างบัญชีแอดมิน"));
          return;
        }
        if (ch === "\u007f" || ch === "\b") {
          if (value.length > 0) {
            value = value.slice(0, -1);
            stdout.write("\b \b");
          }
          continue;
        }
        value += ch;
        stdout.write("*");
      }
    };

    stdin.resume();
    stdin.setRawMode(true);
    stdin.on("data", onData);
  });
}

async function main() {
  console.log("=== Luckyahome: สร้างบัญชีแอดมินใหม่ ===\n");

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  let username;
  let email;
  let nickname;

  try {
    username = (await askQuestion(rl, "ชื่อผู้ใช้ (username): ")).trim();
    email = (await askQuestion(rl, "อีเมลสำหรับรับ OTP: ")).trim();
    nickname = (await askQuestion(rl, "ชื่อเล่นแอดมิน (nickname): ")).trim();
  } finally {
    rl.close();
  }

  const password = await askHiddenPassword("รหัสผ่าน (อย่างน้อย 8 ตัวอักษร): ");
  const confirmPassword = await askHiddenPassword("ยืนยันรหัสผ่านอีกครั้ง: ");

  if (password !== confirmPassword) {
    throw new Error("รหัสผ่านทั้งสองช่องไม่ตรงกัน");
  }

  const created = await adminAuthService.createAdminAccount({
    username,
    email,
    nickname,
    password,
  });

  console.log("\nสร้างบัญชีแอดมินสำเร็จ!");
  console.log(`- ID: ${created.id}`);
  console.log(`- Username: ${created.username}`);
  console.log(`- Email: ${created.email}`);
  console.log(`- Nickname: ${created.nickname}`);
}

main()
  .catch((err) => {
    console.error(`\n[Error] ${err.message || err}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
