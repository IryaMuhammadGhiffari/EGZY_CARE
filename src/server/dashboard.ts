
import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/server/auth";
import { query, withTransaction } from "@/server/db";
import { sendMail } from "@/server/mailer";
import { buildTicketUpdateMail } from "@/server/emailTemplates";

export type AdminTicketRow = {
  id: string;
  ticket_code: string;
  created_at: string;
  updated_at: string;
  requester_name: string;
  requester_email: string | null;
  requester_phone: string | null;
  location: string;
  kiosk_id: string | null;
  service_category: string;
  sub_category: string;
  subject: string;
  description: string;
  supporting_link: string | null;
  priority: string;
  status: string;
  assigned_agent_id: string | null;
  assigned_agent_name: string | null;
  sla_due_at: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  created_by: string | null;
  lat: number | null;
  lng: number | null;
  akurasi_m: number | null;
};

export type DashboardFiltersInput = {
  month?: string;
  status?: string;
  priority?: string;
  service?: string;
  location?: string;
  q?: string;
  point?: string;
  limit?: number;
};

export async function listAdminTickets(filters: DashboardFiltersInput = {}): Promise<AdminTicketRow[]> {
  await requireAdmin();
  const params: unknown[] = [];
  const where: string[] = [];

  if (filters.month && /^\d{4}-\d{2}$/.test(filters.month)) {
    params.push(`${filters.month}-01`);
    where.push(`date_trunc('month', created_at AT TIME ZONE 'Asia/Jakarta') = date_trunc('month', ($${params.length}::date))`);
  }
  if (filters.status && filters.status !== "Semua status") {
    params.push(filters.status);
    where.push(`status = $${params.length}`);
  }
  if (filters.priority && filters.priority !== "Semua prioritas") {
    params.push(filters.priority);
    where.push(`priority = $${params.length}`);
  }
  if (filters.service && filters.service !== "Semua layanan") {
    params.push(filters.service);
    where.push(`service_category = $${params.length}`);
  }
  if (filters.location && filters.location !== "Semua lokasi") {
    params.push(filters.location);
    where.push(`location = $${params.length}`);
  }
  if (filters.q?.trim()) {
    params.push(`%${filters.q.trim().toLowerCase()}%`);
    const p = `$${params.length}`;
    where.push(`(lower(ticket_code) like ${p} or lower(subject) like ${p} or lower(requester_name) like ${p} or lower(coalesce(requester_email,'')) like ${p} or lower(location) like ${p})`);
  }
  if (filters.point && /^-?\d+\.\d+,-?\d+\.\d+$/.test(filters.point)) {
    const [latS, lngS] = filters.point.split(",");
    params.push(Number(latS));
    const latP = `$${params.length}`;
    params.push(Number(lngS));
    const lngP = `$${params.length}`;
    where.push(`lat is not null and lng is not null and round(lat::numeric, 3) = ${latP}::numeric and round(lng::numeric, 3) = ${lngP}::numeric`);
  }

  const limit = Math.min(Math.max(filters.limit ?? 500, 1), 1000);
  params.push(limit);
  const whereSql = where.length ? `where ${where.join(" and ")}` : "";
  return query<AdminTicketRow>(
    `select id, ticket_code, created_at, updated_at, requester_name, requester_email, requester_phone,
            location, kiosk_id, service_category, sub_category, subject, description, supporting_link,
            priority, status, assigned_agent_id, assigned_agent_name, sla_due_at, resolved_at, closed_at, created_by, lat, lng, akurasi_m
     from tickets
     ${whereSql}
     order by created_at desc
     limit $${params.length}`,
    params,
  );
}

export type AgentOption = { id: string; name: string; email: string };

export async function listAgents(): Promise<AgentOption[]> {
  await requireAdmin();
  return query<AgentOption>(
    `select id, coalesce(name, email, id) as name, email
     from "user"
     where role = 'admin'
     order by name asc`,
  );
}

export type UpdateTicketInput = {
  ticketId: string;
  status: string;
  priority: string;
  assignedAgentId: string | null; // null/"": lepaskan
  note: string;
  isInternalNote: boolean;
};

export type UpdateTicketResult = { ok: true } | { ok: false; error: string };

const ALLOWED_STATUS = new Set(["Open", "In Progress", "Pending Vendor", "Resolved", "Closed"]);
const ALLOWED_PRIORITY = new Set(["Low", "Medium", "High", "Critical"]);

export async function updateTicket(input: UpdateTicketInput): Promise<UpdateTicketResult> {
  const session = await requireAdmin();
  const { ticketId } = input;
  const status = input.status;
  const priority = input.priority;
  const note = (input.note ?? "").trim().slice(0, 1200);
  const isInternalNote = Boolean(input.isInternalNote);
  const assignedAgentId = (input.assignedAgentId ?? "").trim() || null;

  if (!ALLOWED_STATUS.has(status)) return { ok: false, error: "Status tidak valid." };
  if (!ALLOWED_PRIORITY.has(priority)) return { ok: false, error: "Prioritas tidak valid." };

  let emailTo: string | null = null;
  let emailName: string | null = null;
  let ticketCode = "";
  let ticketSubject = "";
  let finalStatus = status;
  let finalPriority = priority;
  let finalAgentName: string | null = null;
  let changesForEmail: string[] = [];
  let noteForEmail = "";

  try {
    await withTransaction(async (client) => {
      const currentRes = await client.query(
        `select id, ticket_code, subject, status, priority, assigned_agent_id, assigned_agent_name, requester_email, requester_name
         from tickets where id = $1 for update`,
        [ticketId],
      );
      const current = currentRes.rows[0] as
        | { id: string; ticket_code: string; subject: string; status: string; priority: string; assigned_agent_id: string | null; assigned_agent_name: string | null; requester_email: string | null; requester_name: string | null }
        | undefined;
      if (!current) throw new Error("NOT_FOUND");

      let agentName: string | null = null;
      let agentId: string | null = null;
      if (assignedAgentId) {
        const agentRes = await client.query(
          `select id, coalesce(name, email, id) as name, role from "user" where id = $1 limit 1`,
          [assignedAgentId],
        );
        const agent = agentRes.rows[0] as { id: string; name: string; role: string } | undefined;
        if (!agent || agent.role !== "admin") throw new Error("INVALID_AGENT");
        agentId = agent.id;
        agentName = agent.name;
      }

      const changes: string[] = [];
      if (current.status !== status) changes.push(`Status diubah dari ${current.status} menjadi ${status}`);
      if (current.priority !== priority) changes.push(`Prioritas diubah dari ${current.priority} menjadi ${priority}`);
      const prevAgent = current.assigned_agent_id ?? null;
      if (prevAgent !== agentId) {
        if (agentId && agentName) changes.push(`Tiket ditugaskan kepada ${agentName}`);
        else changes.push("Penugasan agen dilepas");
      }

      await client.query(
        `update tickets
         set status = $2,
             priority = $3,
             assigned_agent_id = $4,
             assigned_agent_name = $5,
             updated_at = now()
         where id = $1`,
        [ticketId, status, priority, agentId, agentName],
      );

      const actorName = session.user.name ?? session.user.email ?? "Admin";
      const actorId = session.user.id;

      if (changes.length > 0) {
        await client.query(
          `insert into ticket_comments (ticket_id, user_id, user_name, user_role, message, is_internal_note)
           values ($1,$2,$3,'system',$4,false)`,
          [ticketId, actorId, "Sistem", changes.join(" · ")],
        );
      }

      if (note) {
        await client.query(
          `insert into ticket_comments (ticket_id, user_id, user_name, user_role, message, is_internal_note)
           values ($1,$2,$3,'agent',$4,$5)`,
          [ticketId, actorId, actorName, note, isInternalNote],
        );
      }

      emailTo = current.requester_email;
      emailName = current.requester_name;
      ticketCode = current.ticket_code;
      ticketSubject = current.subject;
      finalStatus = status;
      finalPriority = priority;
      finalAgentName = agentName;
      changesForEmail = changes;
      noteForEmail = isInternalNote ? "" : note;
    });

    if (emailTo && (changesForEmail.length > 0 || noteForEmail)) {
      try {
        const mail = buildTicketUpdateMail({
          to: emailTo,
          ticket_code: ticketCode,
          requester_name: emailName || "Bapak/Ibu",
          subject: ticketSubject,
          status: finalStatus,
          priority: finalPriority,
          assigned_agent_name: finalAgentName,
          note: noteForEmail,
        });
        await sendMail(mail);
      } catch (err) {
        console.error("Gagal kirim email pembaruan tiket:", err);
      }
    }

    revalidatePath("/dashboard");
    revalidatePath("/track");
    revalidatePath(`/tickets/${input.ticketId}`);
    return { ok: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    if (msg === "NOT_FOUND") return { ok: false, error: "Tiket tidak ditemukan." };
    if (msg === "INVALID_AGENT") return { ok: false, error: "Agen tidak valid." };
    console.error("updateTicket gagal:", error);
    return { ok: false, error: "Gagal menyimpan perubahan. Coba lagi." };
  }
}

export async function resolveTicket(ticketId: string): Promise<UpdateTicketResult> {
  await requireAdmin();
  const rows = await query<{ priority: string; assigned_agent_id: string | null }>(
    `select priority, assigned_agent_id from tickets where id = $1 limit 1`,
    [ticketId],
  );
  const current = rows[0];
  if (!current) return { ok: false, error: "Tiket tidak ditemukan." };
  return updateTicket({
    ticketId,
    status: "Resolved",
    priority: current.priority,
    assignedAgentId: current.assigned_agent_id,
    note: "",
    isInternalNote: false,
  });
}


