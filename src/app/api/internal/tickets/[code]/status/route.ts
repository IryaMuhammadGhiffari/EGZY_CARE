import { NextRequest, NextResponse } from "next/server";
import { query } from "@/server/db";

function unauthorized() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}
function checkAuth(request: NextRequest) {
  const token = process.env.INTERNAL_INTAKE_TOKEN;
  const got = request.headers.get("x-egzy-intake-token");
  return !!token && !!got && got === token;
}

const STATUS_MAP: Record<string, string> = {
  baru: "Open",
  dikerjakan: "In Progress",
  menunggu: "Pending Vendor",
  selesai: "Resolved",
  dibatalkan: "Closed",
  open: "Open",
  "in progress": "In Progress",
  "pending vendor": "Pending Vendor",
  resolved: "Resolved",
  closed: "Closed",
};

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  if (!checkAuth(request)) return unauthorized();
  const { code } = await context.params;
  let body: any = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }

  const rawStatus = String(body.status || "").trim().toLowerCase();
  const mapped = STATUS_MAP[rawStatus] || null;
  const repairPic = typeof body.repair_pic === "string" ? body.repair_pic.trim().slice(0, 255) : null;
  const repairPhotoUrl = typeof body.repair_photo_url === "string" && body.repair_photo_url.trim() ? body.repair_photo_url : null;
  const adminNote = typeof body.admin_note === "string" ? body.admin_note.trim().slice(0, 5000) : null;

  const fields: string[] = [];
  const values: any[] = [];
  let i = 1;
  if (mapped) { fields.push(`status = $${i++}`); values.push(mapped); }
  if (body.repair_pic !== undefined) { fields.push(`repair_pic = $${i++}`); values.push(repairPic || null); }
  if (body.repair_photo_url !== undefined) { fields.push(`repair_photo_url = $${i++}`); values.push(repairPhotoUrl); }
  if (body.admin_note !== undefined) { fields.push(`admin_note = $${i++}`); values.push(adminNote || null); }
  if (mapped === "Resolved") { fields.push(`resolved_at = coalesce(resolved_at, now())`); }
  if (mapped === "Closed") { fields.push(`closed_at = coalesce(closed_at, now())`); }
  if (fields.length === 0) return NextResponse.json({ ok: true, skipped: true });

  fields.push(`updated_at = now()`);
  values.push(code);
  const rows = await query(
    `update tickets set ${fields.join(", ")} where upper(ticket_code)=upper($${i}) returning id, ticket_code, status`,
    values,
  );
  if (!rows[0]) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true, ticket: rows[0] });
}
