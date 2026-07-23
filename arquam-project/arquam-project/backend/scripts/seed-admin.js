// scripts/seed-admin.js
// Creates the first admin account. Run once:
//   node scripts/seed-admin.js "نام مدیر" admin@arquam.ir "PasswordAtLeast8Chars"
'use strict';

const db = require('../src/db');
const { hashPassword } = require('../src/utils/crypto');

const [, , name, email, password] = process.argv;

if (!name || !email || !password) {
  console.log('استفاده صحیح:');
  console.log('  node scripts/seed-admin.js "نام مدیر" admin@arquam.ir "رمزعبور۸کاراکتری"');
  process.exit(1);
}
if (password.length < 8) {
  console.log('خطا: رمز عبور باید حداقل ۸ کاراکتر باشد.');
  process.exit(1);
}

const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
if (existing) {
  console.log(`کاربری با ایمیل ${email} از قبل وجود دارد (id=${existing.id}).`);
  process.exit(1);
}

const password_hash = hashPassword(password);
const info = db.prepare(
  'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)'
).run(name, email, password_hash, 'admin');

console.log(`✅ حساب مدیر ساخته شد (id=${info.lastInsertRowid}). حالا می‌توانید با این ایمیل/رمز در پنل مدیریت وارد شوید.`);
