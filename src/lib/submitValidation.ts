import { z } from "zod";

import {
  PRIORITIES,
  SERVICE_CATEGORIES,
  SUB_CATEGORIES,
  type Priority,
  type ServiceCategory,
} from "@/lib/ticketConfig";
import {
  ALLOWED_ATTACHMENT_EXTENSIONS,
  ALLOWED_ATTACHMENT_TYPES,
  MAX_ATTACHMENTS,
  MAX_ATTACHMENT_BYTES,
  isAllowedAttachment,
} from "@/server/storage";

const serviceLabels = SERVICE_CATEGORIES.map((service) => service.label) as [
  ServiceCategory,
  ...ServiceCategory[],
];
const priorityValues = PRIORITIES.map((priority) => priority.value) as [
  Priority,
  ...Priority[],
];

export const attachmentSchema = z.object({
  fileName: z.string().min(1).max(200),
  fileType: z.string().min(1).max(120),
  fileSize: z.number().int().positive().max(MAX_ATTACHMENT_BYTES),
});

export const createTicketSchema = z
  .object({
    service_category: z.enum(serviceLabels, {
      message: "Pilih jenis layanan.",
    }),
    sub_category: z.string().min(1, "Pilih kendala spesifik."),
    priority: z.enum(priorityValues).default("Medium"),
    description: z
      .string()
      .trim()
      .min(10, "Tuliskan kendala minimal 10 karakter.")
      .max(1200),
    location: z.string().trim().min(1, "Lokasi kiosk wajib diisi."),
    kiosk_id: z
      .string()
      .trim()
      .max(120)
      .optional()
      .transform((value) => value || undefined),
    requester_name: z.string().trim().min(1, "Nama wajib diisi."),
    requester_phone: z.string().trim().min(1, "Nomor WhatsApp wajib diisi."),
    requester_email: z
      .string()
      .trim()
      .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Masukkan email yang valid."),
    consent: z.literal(true, {
      message: "Centang persetujuan di atas sebelum mengirim tiket.",
    }),
    lat: z.number().gte(-90).lte(90).optional(),
    lng: z.number().gte(-180).lte(180).optional(),
    akurasi_m: z.number().positive().finite().optional(),
    attachments: z.array(attachmentSchema).max(MAX_ATTACHMENTS).default([]),
  })
  .strict();

export type CreateTicketInput = z.input<typeof createTicketSchema>;

export const FORBIDDEN_TICKET_FIELDS = [
  "ticket_code",
  "status",
  "sla_due_at",
  "assigned_agent_id",
  "assigned_agent_name",
  "id",
  "created_by",
  "subject",
  "resolved_at",
  "closed_at",
] as const;

export function findForbiddenTicketFields(
  input: Record<string, unknown>,
): string[] {
  return FORBIDDEN_TICKET_FIELDS.filter((key) => key in input);
}

export function validateAttachment(file: {
  fileName: string;
  fileType: string;
  fileSize: number;
}): string | null {
  const ext = file.fileName.toLowerCase().slice(file.fileName.lastIndexOf("."));
  if (file.fileSize > MAX_ATTACHMENT_BYTES) {
    return `"${file.fileName}" melebihi 10MB.`;
  }
  if (!isAllowedAttachment(file.fileName, file.fileType)) {
    return `Format "${file.fileName}" tidak didukung. Gunakan JPG, PNG, PDF, atau file LOG.`;
  }
  if (
    !ALLOWED_ATTACHMENT_TYPES.has(file.fileType) &&
    !ALLOWED_ATTACHMENT_EXTENSIONS.has(ext)
  ) {
    return `Format "${file.fileName}" tidak didukung. Gunakan JPG, PNG, PDF, atau file LOG.`;
  }
  return null;
}

export function validateStep1(data: {
  service_category?: string;
  sub_category?: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!data.service_category) errors.service_category = "Pilih jenis layanan.";
  if (!data.sub_category) errors.sub_category = "Pilih kendala spesifik.";
  if (
    data.service_category &&
    data.sub_category &&
    !SUB_CATEGORIES[data.service_category as ServiceCategory]?.includes(
      data.sub_category,
    )
  ) {
    errors.sub_category = "Pilih kendala spesifik.";
  }
  return errors;
}

export function validateStep2(data: {
  description?: string;
  location?: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!data.description || data.description.trim().length < 10) {
    errors.description = "Tuliskan kendala minimal 10 karakter.";
  }
  if (!data.location || !data.location.trim()) {
    errors.location = "Lokasi kiosk wajib diisi.";
  }
  return errors;
}

export function validateStep3(data: {
  requester_name?: string;
  requester_phone?: string;
  requester_email?: string;
  consent?: boolean;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!data.requester_name?.trim()) errors.requester_name = "Nama wajib diisi.";
  if (!data.requester_phone?.trim())
    errors.requester_phone = "Nomor WhatsApp wajib diisi.";
  if (!data.requester_email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.requester_email.trim())) {
    errors.requester_email = "Masukkan email yang valid.";
  }
  if (data.consent !== true) {
    errors.consent = "Centang persetujuan di atas sebelum mengirim tiket.";
  }
  return errors;
}
