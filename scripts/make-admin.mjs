// Ubah role pengguna menjadi admin.
// Pemakaian: npm run make-admin -- email@contoh.id
import { Pool } from "@neondatabase/serverless";

const email = process.argv[2];
if (!email) {
  console.error("Sebutkan email: npm run make-admin -- email@contoh.id");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL belum diatur. Isi .env.local lebih dulu.");
  process.exit(1);
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

try {
  const { rows } = await pool.query(
    `update "user" set role = 'admin', updated_at = now()
     where lower(email) = lower($1)
     returning id, email, role`,
    [email],
  );
  if (rows.length === 0) {
    console.error(`Pengguna dengan email ${email} tidak ditemukan.`);
    process.exitCode = 1;
  } else {
    console.log(`${rows[0].email} sekarang berperan ${rows[0].role}.`);
  }
} finally {
  await pool.end();
}
