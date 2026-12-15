import { getSession } from "@/server/auth";
import { query } from "@/server/db";
import { getStorage } from "@/server/storage";

export type TicketListItem = {
  id: string;
  ticket_code: string;
  subject: string;
  status: string;
  priority: string;
  created_at: string;
  updated_at: string;
  sla_due_at: string | null;
  service_category: string;
  location: string;
};

export type TicketDetail = TicketListItem & {
  requester_name: string;
  requester_email: string | null;
  requester_phone: string | null;
  kiosk_id: string | null;
  sub_category: string;
  description: string;
  supporting_link: string | null;
  assigned_agent_name: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  created_by: string | null;
  lat: number | null;
  lng: number | null;
  akurasi_m: number | null;
  repair_pic: string | null;
  repair_photo_url: string | null;
  admin_note: string | null;
};

export type TicketComment = {
  id: string;
  created_at: string;
  user_name: string | null;
  user_role: string;
  message: string;
};

export type TicketAttachment = {
  id: string;
  file_name: string | null;
  file_type: string | null;
  file_size: number | null;
  url: string;
};

function normalizeTerm(term?: string): { kind: "code" | "email" | "none"; value: string } {
  const raw = (term ?? "").trim();
  if (!raw) return { kind: "none", value: "" };
  if (/^EGZ-\d{4}-\d{4}$/i.test(raw) || (/^[A-Z0-9-]{6,}$/i.test(raw) && raw.toUpperCase().startsWith("EGZ"))) {
    return { kind: "code", value: raw.toUpperCase() };
  }
  if (raw.includes("@")) return { kind: "email", value: raw.toLowerCase() };
  if (/^[A-Z]{2,}-/i.test(raw)) return { kind: "code", value: raw.toUpperCase() };
  return { kind: "email", value: raw.toLowerCase() };
}

export async function listMyTickets(term?: string): Promise<TicketListItem[]> {
  const session = await getSession();
  const user = session?.user;
  const isAdmin = user?.role === "admin";
  const t = normalizeTerm(term);
  const params: unknown[] = [];
  const where: string[] = [];

  // Mode publik (tanpa login): wajib ada kata kunci (kode tiket/email) agar tidak bocor semua data.
  if (!user) {
    if (t.kind === "none") return [];
  } else if (!isAdmin) {
    params.push(user.id);
    where.push(`created_by = $${params.length}`);
  }

  if (t.kind === "code") {
    params.push(t.value);
    where.push(`upper(ticket_code) = $${params.length}`);
  } else if (t.kind === "email") {
    params.push(t.value);
    where.push(`lower(requester_email) = $${params.length}`);
  }

  const whereSql = where.length ? `where ${where.join(" and ")}` : "";
  params.push(20);
  const limitIdx = params.length;

  return query<TicketListItem>(
    `select id, ticket_code, subject, status, priority, created_at, updated_at, sla_due_at, service_category, location
     from tickets
     ${whereSql}
     order by created_at desc
     limit $${limitIdx}`,
    params,
  );
}

async function getTicketRow(id: string): Promise<TicketDetail | null> {
  const rows = await query<TicketDetail>(
    `select id, ticket_code, subject, status, priority, created_at, updated_at, sla_due_at,
            service_category, location, requester_name, requester_email, requester_phone,
            kiosk_id, sub_category, description, supporting_link, assigned_agent_name,
            resolved_at, closed_at, created_by, lat, lng, akurasi_m, repair_pic, repair_photo_url, admin_note
     from tickets where id = $1 limit 1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function getTicket(id: string): Promise<TicketDetail | null> {
  const session = await getSession();
  const ticket = await getTicketRow(id);
  if (!ticket) return null;
  const user = session?.user;
  if (!user) return ticket; // akses publik via link/id tiket
  const isAdmin = user.role === "admin";
  if (!isAdmin && ticket.created_by && ticket.created_by !== user.id) return null;
  return ticket;
}

export async function listTicketComments(ticketId: string): Promise<TicketComment[]> {
  return query<TicketComment>(
    `select id, created_at, user_name, user_role, message
     from ticket_comments
     where ticket_id = $1 and is_internal_note = false
     order by created_at asc`,
    [ticketId],
  );
}

export async function listTicketAttachments(ticketId: string): Promise<TicketAttachment[]> {
  const rows = await query<{ id: string; file_name: string | null; file_type: string | null; file_size: number | null; file_key: string }>(
    `select id, file_name, file_type, file_size, file_key
     from ticket_attachments
     where ticket_id = $1
     order by created_at asc`,
    [ticketId],
  );
  const storage = getStorage();
  return Promise.all(
    rows.map(async (row) => ({
      id: row.id,
      file_name: row.file_name,
      file_type: row.file_type,
      file_size: row.file_size === null ? null : Number(row.file_size),
      url: await storage.createDownloadUrl(row.file_key),
    })),
  );
}

export async function addRequesterComment(ticketId: string, message: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await getSession();
  const text = message.trim();
  if (!text) return { ok: false, error: "Pesan tidak boleh kosong." };
  if (text.length > 2000) return { ok: false, error: "Pesan terlalu panjang." };

  const ticket = await getTicketRow(ticketId);
  if (!ticket) return { ok: false, error: "Tiket tidak ditemukan." };

  const user = session?.user;
  if (user) {
    const isAdmin = user.role === "admin";
    if (!isAdmin && ticket.created_by && ticket.created_by !== user.id) {
      return { ok: false, error: "Tiket tidak ditemukan." };
    }
    await query(
      `insert into ticket_comments (ticket_id, user_id, user_name, user_role, message, is_internal_note)
       values ($1,$2,$3,$4,$5,false)`,
      [ticketId, user.id, user.name ?? user.email ?? "Pengguna", isAdmin ? "admin" : "requester", text],
    );
    return { ok: true };
  }

  // anonim: izinkan balasan sebagai pengadu (tanpa akun)
  await query(
    `insert into ticket_comments (ticket_id, user_id, user_name, user_role, message, is_internal_note)
     values ($1,null,$2,'requester',$3,false)`,
    [ticketId, ticket.requester_name || "Pengadu", text],
  );
  return { ok: true };
}
