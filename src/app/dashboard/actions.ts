"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/server/auth";
import { resolveTicket, updateTicket, type UpdateTicketInput, type UpdateTicketResult } from "@/server/dashboard";
import { deleteKioskAsset, upsertKioskAsset, type AssetInput } from "@/server/assets";
import { query } from "@/server/db";
import { getStorage } from "@/server/storage";

export async function updateTicketAction(input: UpdateTicketInput): Promise<UpdateTicketResult> {
  return updateTicket(input);
}

export async function resolveTicketAction(ticketId: string): Promise<UpdateTicketResult> {
  return resolveTicket(ticketId);
}

export type AdminComment = {
  id: string;
  created_at: string;
  user_name: string | null;
  user_role: string;
  message: string;
  is_internal_note: boolean;
};

export async function listTicketCommentsForAdmin(ticketId: string): Promise<AdminComment[]> {
  await requireAdmin();
  return query<AdminComment>(
    `select id, created_at, user_name, user_role, message, is_internal_note
     from ticket_comments
     where ticket_id = $1
     order by created_at asc`,
    [ticketId],
  );
}

export async function listTicketAttachmentsForAdmin(ticketId: string): Promise<{ id: string; file_name: string | null; file_type: string | null; file_size: number | null; url: string }[]> {
  await requireAdmin();
  const rows = await query<{ id: string; file_name: string | null; file_type: string | null; file_size: number | null; file_key: string }>(
    `select id, file_name, file_type, file_size, file_key
     from ticket_attachments where ticket_id = $1 order by created_at asc`,
    [ticketId],
  );
  const storage = getStorage();
  return Promise.all(rows.map(async (row) => ({
    id: row.id,
    file_name: row.file_name,
    file_type: row.file_type,
    file_size: row.file_size === null ? null : Number(row.file_size),
    url: await storage.createDownloadUrl(row.file_key),
  })));
}

export async function upsertKioskAssetAction(input: AssetInput) {
  const res = await upsertKioskAsset(input);
  if (res.ok) revalidatePath("/dashboard/aset");
  return res;
}

export async function deleteKioskAssetAction(id: string) {
  const res = await deleteKioskAsset(id);
  if (res.ok) revalidatePath("/dashboard/aset");
  return res;
}
