import { existsSync, readFileSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";

// Muat .env.local tanpa dependensi tambahan agar tes database bisa berjalan.
if (!process.env.DATABASE_URL && existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
    if (!match) continue;
    const value = match[2].replace(/^["']|["']$/g, "");
    process.env[match[1]] ??= value;
  }
}

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("trigger tiket", () => {
  const suffix = Date.now().toString(36);
  const location = `Lokasi Uji ${suffix}`;
  const subCategory = "Printer Macet / Kertas Habis";

  afterAll(async () => {
    const { getPool } = await import("@/server/db");
    await getPool().end();
  });

  it("mengisi ticket_code, subject, dan sla_due_at saat insert", async () => {
    const { query } = await import("@/server/db");

    const rows = await query<{
      id: string;
      ticket_code: string;
      subject: string;
      created_at: string;
      sla_due_at: string;
    }>(
      `insert into tickets
         (requester_name, requester_email, location, service_category, sub_category, description)
       values ($1, $2, $3, $4, $5, $6)
       returning id, ticket_code, subject, created_at, sla_due_at`,
      [
        "Penguji Trigger",
        `trigger-${suffix}@contoh.id`,
        location,
        "Kiosk Hardware",
        subCategory,
        "Tiket uji otomatis untuk memastikan trigger basis data bekerja.",
      ],
    );

    const ticket = rows[0];
    try {
      expect(ticket.ticket_code).toMatch(/^EGZ-\d{4}-\d{4,}$/);
      expect(ticket.subject).toBe(`${subCategory} — ${location}`);

      const created = new Date(ticket.created_at).getTime();
      const due = new Date(ticket.sla_due_at).getTime();
      expect(due - created).toBe(60 * 60 * 1000);
    } finally {
      await query(`delete from tickets where id = $1`, [ticket.id]);
    }
  });
});
