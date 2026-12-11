import { NextRequest, NextResponse } from "next/server";
import { query } from "@/server/db";
import { listTicketAttachments } from "@/server/tickets";

function unauthorized() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

function checkAuth(request: NextRequest) {
  const token = process.env.INTERNAL_INTAKE_TOKEN;
  const got = request.headers.get("x-egzy-intake-token");
  return !!token && !!got && got === token;
}

async function getTicketByCode(code: string) {
  const rows = await query<{ id: string; ticket_code: string; requester_name: string | null }>(
    `select id, ticket_code, requester_name from tickets where upper(ticket_code)=upper($1) limit 1`,
    [code],
  );
  return rows[0] ?? null;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  if (!checkAuth(request)) return unauthorized();
  const { code } = await context.params;
  const ticket = await getTicketByCode(code);
  if (!ticket) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const comments = await query(
    `select id, created_at, user_name, user_role, message
     from ticket_comments
     where ticket_id = $1 and is_internal_note = false
     order by created_at asc`,
    [ticket.id],
  );
  const attachments = await listTicketAttachments(ticket.id);
  const base = new URL(request.url).origin;
  const mapped = attachments.map((a) => ({
    ...a,
    url: a.url.startsWith("http") ? a.url : base + a.url,
  }));
  return NextResponse.json({ ticket_code: ticket.ticket_code, comments, attachments: mapped });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  if (!checkAuth(request)) return unauthorized();
  const { code } = await context.params;
  const ticket = await getTicketByCode(code);
  if (!ticket) return NextResponse.json({ error: "Not found" }, { status: 404 });

  let body: { message?: string; user_name?: string } = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }

  const text = (body.message ?? "").trim();
  if (!text) return NextResponse.json({ error: "Pesan kosong." }, { status: 400 });
  if (text.length > 2000) return NextResponse.json({ error: "Pesan terlalu panjang." }, { status: 400 });
  const name = (body.user_name ?? "Admin EGZY").trim().slice(0, 100) || "Admin EGZY";

  const rows = await query(
    `insert into ticket_comments (ticket_id, user_id, user_name, user_role, message, is_internal_note)
     values ($1, null, $2, 'admin', $3, false)
     returning id, created_at, user_name, user_role, message`,
    [ticket.id, name, text],
  );
  return NextResponse.json({ ok: true, comment: rows[0] }, { status: 201 });
}
