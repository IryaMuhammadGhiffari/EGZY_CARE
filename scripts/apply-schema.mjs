// Jalankan db/schema.sql pada DATABASE_URL (branch "dev").
// Pemakaian: node --env-file=.env.local scripts/apply-schema.mjs [--seed-only]
import { readFileSync } from "node:fs";
import { Pool } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL belum diatur. Isi .env.local lebih dulu.");
  process.exit(1);
}

const sql = readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8");
const pool = new Pool({ connectionString: url });

try {
  const masked = url.replace(/:[^:@/]+@/, ":***@");
  console.log(`Menjalankan db/schema.sql pada ${masked}`);
  await pool.query(sql);
  const { rows } = await pool.query(
    "select count(*)::int as articles from kb_articles",
  );
  console.log(`Selesai. kb_articles berisi ${rows[0].articles} artikel.`);
} catch (error) {
  console.error("Gagal menjalankan skema:", error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
