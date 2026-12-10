"use server";

import { randomUUID } from "node:crypto";

import { SUB_CATEGORIES, findService, type ServiceCategory } from "@/lib/ticketConfig";
import {
  createTicketSchema,
  findForbiddenTicketFields,
  validateAttachment,
  type CreateTicketInput,
} from "@/lib/submitValidation";
import { getSession } from "@/server/auth";
import { withTransaction } from "@/server/db";
import { sendMail } from "@/server/mailer";
import { buildTicketReceivedMail } from "@/server/emailTemplates";
import { bridgeTicketToInternal } from "@/server/internalBridge";
import {
  buildObjectKey,
  getStorage,
  sanitizeFileName,
  type UploadTarget,
} from "@/server/storage";

export type { CreateTicketInput };

export type CreateTicketResult = {
  id: string;
  ticket_code: string;
  subject: string;
  priority: string;
  sla_due_at: string | null;
  uploads: UploadTarget[];
};

export type CreateTicketState =
  | { ok: true; data: CreateTicketResult }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

function fieldErrors(
  issues: { path: PropertyKey[]; message: string }[],
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !out[key]) out[key] = issue.message;
  }
  return out;
}

function roundCoord(value: number | undefined): number | null {
  if (value === undefined || Number.isNaN(value)) return null;
  return Math.round(value * 100000) / 100000;
}

export async function createTicket(
  input: CreateTicketInput,
): Promise<CreateTicketState> {
  const forbidden = findForbiddenTicketFields(input as Record<string, unknown>);
  if (forbidden.length > 0) {
    return { ok: false, error: "Data tidak valid." };
  }

  const parsed = createTicketSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Data tidak valid.",
      fieldErrors: fieldErrors(parsed.error.issues),
    };
  }

  const data = parsed.data;
  const allowedSubs = SUB_CATEGORIES[data.service_category as ServiceCategory];
  if (!allowedSubs.includes(data.sub_category)) {
    return {
      ok: false,
      error: "Kendala spesifik tidak sesuai dengan jenis layanan.",
      fieldErrors: { sub_category: "Pilih kendala spesifik." },
    };
  }

  for (const file of data.attachments) {
    const message = validateAttachment(file);
    if (message) return { ok: false, error: message };
  }

  const session = await getSession();
  const userId = session?.user?.id ?? null;
  const storageOwner = userId ?? "anon";
  const ticketId = randomUUID();
  const storage = getStorage();

  const prepared = await Promise.all(
    data.attachments.map(async (file) => {
      const fileKey = buildObjectKey(storageOwner, ticketId, file.fileName);
      const stored = {
        fileKey,
        fileName: sanitizeFileName(file.fileName),
        fileType: file.fileType,
        fileSize: file.fileSize,
      };
      const upload = await storage.createUploadUrl(stored);
      return { stored, upload };
    }),
  );

  try {
    const result = await withTransaction(async (client) => {
      const ticketRes = await client.query(
        `insert into tickets (
          id, created_by, requester_name, requester_email, requester_phone,
          location, kiosk_id, service_category, sub_category, description,
          priority, consent_data_accuracy, consent_remote_access,
          lat, lng, akurasi_m
        ) values (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16
        )
        returning id, ticket_code, subject, priority, sla_due_at`,
        [
          ticketId,
          userId,
          data.requester_name,
          data.requester_email,
          data.requester_phone,
          data.location,
          data.kiosk_id ?? null,
          data.service_category,
          data.sub_category,
          data.description,
          data.priority,
          true,
          true,
          roundCoord(data.lat),
          roundCoord(data.lng),
          data.akurasi_m ?? null,
        ],
      );

      const ticket = ticketRes.rows[0] as {
        id: string;
        ticket_code: string;
        subject: string;
        priority: string;
        sla_due_at: Date | string | null;
      };

      for (const item of prepared) {
        await client.query(
          `insert into ticket_attachments
            (ticket_id, ticket_code, created_by, file_key, file_name, file_type, file_size)
           values ($1,$2,$3,$4,$5,$6,$7)`,
          [
            ticket.id,
            ticket.ticket_code,
            userId,
            item.stored.fileKey,
            item.stored.fileName,
            item.stored.fileType,
            item.stored.fileSize,
          ],
        );
      }

      return ticket;
    });

    if (data.requester_email) {
      try {
        const mail = buildTicketReceivedMail({
          to: data.requester_email,
          ticket_code: result.ticket_code,
          requester_name: data.requester_name,
          location: data.location,
          service_category: data.service_category,
          sub_category: data.sub_category,
          priority: result.priority,
          sla_due_at: result.sla_due_at,
          subject: result.subject,
        });
        await sendMail(mail);
      } catch (err) {
        console.error("Gagal kirim email tiket diterima:", err);
      }
    }

    try {
      const svc = findService(data.service_category);
      await bridgeTicketToInternal({
        ticketCode: result.ticket_code,
        requesterName: data.requester_name,
        requesterEmail: data.requester_email || undefined,
        requesterPhone: data.requester_phone,
        location: data.location,
        kioskId: data.kiosk_id || undefined,
        serviceCategory: data.service_category,
        serviceCategoryShort: svc?.short ?? data.service_category,
        subCategory: data.sub_category,
        description: data.description,
        supportingLink: undefined,
        priority: result.priority,
        lat: typeof data.lat === "number" ? data.lat : undefined,
        lng: typeof data.lng === "number" ? data.lng : undefined,
        akurasiM: typeof data.akurasi_m === "number" ? data.akurasi_m : undefined,
      });
    } catch (err) {
      console.error("Gagal sinkron tiket ke web internal:", err);
    }

    return {
      ok: true,
      data: {
        id: result.id,
        ticket_code: result.ticket_code,
        subject: result.subject,
        priority: result.priority,
        sla_due_at: result.sla_due_at
          ? new Date(result.sla_due_at).toISOString()
          : null,
        uploads: prepared.map((item) => item.upload),
      },
    };
  } catch (error) {
    console.error("createTicket gagal:", error);
    return { ok: false, error: "Gagal mengirim tiket." };
  }
}


