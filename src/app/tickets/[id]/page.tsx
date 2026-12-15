import Link from "next/link";
import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";

import { PriorityBadge } from "@/components/PriorityBadge";
import { ReplyForm } from "@/components/ReplyForm";
import { StatusBadge } from "@/components/StatusBadge";
import { formatRelative, plainText, slaState } from "@/lib/format";
import { addRequesterComment, getTicket, listTicketAttachments, listTicketComments } from "@/server/tickets";
import { AutoRefresh } from "@/components/AutoRefresh";

export const dynamic = "force-dynamic";

function formatDateTime(value: string | null | undefined) {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(d);
}

function formatBytes(n: number | null) {
  if (n === null || Number.isNaN(n)) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export default async function TicketDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ticket = await getTicket(id);
  if (!ticket) notFound();

  const [comments, attachments] = await Promise.all([
    listTicketComments(ticket.id),
    listTicketAttachments(ticket.id),
  ]);

  async function replyAction(_prev: { ok: boolean; error?: string }, formData: FormData) {
    "use server";
    const result = await addRequesterComment(id, String(formData.get("message") ?? ""));
    if (!result.ok) return { ok: false, error: result.error };
    revalidatePath(`/tickets/${id}`);
    revalidatePath("/track");
    return { ok: true };
  }

  const sla = slaState(ticket.sla_due_at, ticket.status);

  return (
    <div className="mx-auto max-w-4xl px-5 py-12">
      <AutoRefresh intervalMs={10000} />
      <Link href="/track" className="text-sm text-muted-foreground hover:text-foreground">&larr; Kembali ke pelacakan</Link>

      <div className="mt-6 rounded-2xl border border-border bg-card p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs tracking-[0.14em] text-muted-foreground">{ticket.ticket_code}</p>
            <h1 className="mt-2 font-display text-2xl font-semibold text-foreground">{ticket.subject}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={ticket.status} />
            <PriorityBadge priority={ticket.priority} />
            {sla ? <span className="text-xs text-primary">{sla}</span> : null}
          </div>
        </div>

        <dl className="mt-8 grid gap-5 sm:grid-cols-2">
          <Field label="Pengadu" value={`${ticket.requester_name}${ticket.requester_email ? ` (${ticket.requester_email})` : ""}`} />
          <Field label="Lokasi / ID Kiosk" value={`${ticket.location}${ticket.kiosk_id ? ` · ${ticket.kiosk_id}` : ""}`} />
          <Field label="Target respons" value={ticket.sla_due_at ? formatDateTime(ticket.sla_due_at) : "Tanpa SLA"} />
          <Field label="Kategori" value={`${ticket.service_category} / ${ticket.sub_category}`} />
          <Field label="Agen" value={ticket.assigned_agent_name || "Belum ditugaskan"} />
          <Field label="Dibuat" value={`${formatDateTime(ticket.created_at)} (${formatRelative(ticket.created_at)})`} />
        </dl>

        <div className="mt-8 border-t border-border pt-6">
          <h2 className="font-display text-base font-semibold">Deskripsi</h2>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{plainText(ticket.description)}</p>
        </div>

        {(ticket.repair_pic || ticket.repair_photo_url || ticket.admin_note) ? (
          <div className="mt-6 rounded-xl border border-border bg-background/40 p-4">
            <h2 className="font-display text-base font-semibold">Penanganan</h2>
            <dl className="mt-3 grid gap-3 sm:grid-cols-2">
              {ticket.repair_pic ? <div><dt className="text-xs text-muted-foreground">PIC perbaikan</dt><dd className="text-sm text-foreground">{ticket.repair_pic}</dd></div> : null}
              {ticket.admin_note ? <div className="sm:col-span-2"><dt className="text-xs text-muted-foreground">Catatan admin</dt><dd className="whitespace-pre-wrap text-sm text-foreground">{ticket.admin_note}</dd></div> : null}
            </dl>
            {ticket.repair_photo_url ? (
              <div className="mt-3">
                <p className="text-xs text-muted-foreground">Foto bukti perbaikan</p>
                <a href={ticket.repair_photo_url} target="_blank" rel="noreferrer" className="mt-2 block overflow-hidden rounded-xl border border-border">
                  <img src={ticket.repair_photo_url} alt="Foto bukti perbaikan" loading="lazy" className="block max-h-80 w-full bg-black/20 object-contain" />
                </a>
              </div>
            ) : null}
          </div>
        ) : null}

        {ticket.lat != null && ticket.lng != null ? (
          <div className="mt-6">
            <h2 className="font-display text-base font-semibold">Lokasi GPS</h2>
            <div className="mt-3 overflow-hidden rounded-xl border border-border bg-background/40">
              <iframe
                title="Peta lokasi tiket"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="block aspect-[16/10] w-full border-0"
                src={'https://www.openstreetmap.org/export/embed.html?bbox=' + (Number(ticket.lng)-0.01) + '%2C' + (Number(ticket.lat)-0.01) + '%2C' + (Number(ticket.lng)+0.01) + '%2C' + (Number(ticket.lat)+0.01) + '&layer=mapnik&marker=' + Number(ticket.lat) + '%2C' + Number(ticket.lng)}
              />
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <a href={'https://www.google.com/maps?q=' + ticket.lat + ',' + ticket.lng} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-4">Buka di Google Maps</a>
              <span>{Number(ticket.lat).toFixed(5)}, {Number(ticket.lng).toFixed(5)}{ticket.akurasi_m ? ` (±${Math.round(ticket.akurasi_m)} m)` : ''}</span>
            </div>
          </div>
        ) : null}

        {ticket.supporting_link ? (
          <div className="mt-6">
            <h2 className="font-display text-base font-semibold">Tautan pendukung</h2>
            <a href={ticket.supporting_link} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm text-primary underline underline-offset-4">
              {ticket.supporting_link}
            </a>
          </div>
        ) : null}

        <div className="mt-6">
          <h2 className="font-display text-base font-semibold">Lampiran</h2>
          {attachments.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">Tidak ada lampiran.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {attachments.map((file) => {
                const isImage = (file.file_type || "").startsWith("image/") || /\.(jpg|jpeg|png|gif|webp)$/i.test(file.file_name || "");
                return (
                  <li key={file.id} className="overflow-hidden rounded-xl border border-border bg-background/50">
                    {isImage ? (
                      <a href={file.url} target="_blank" rel="noreferrer" className="block">
                        <img src={file.url} alt={file.file_name || "Lampiran"} loading="lazy" className="block max-h-80 w-full bg-black/20 object-contain" />
                      </a>
                    ) : null}
                    <div className="flex items-center justify-between gap-3 px-4 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm text-foreground">{file.file_name || "Lampiran"}</p>
                        <p className="text-xs text-muted-foreground">{file.file_type || "file"}{file.file_size ? ` · ${formatBytes(file.file_size)}` : ""}</p>
                      </div>
                      <a href={file.url} target="_blank" rel="noreferrer" className="shrink-0 text-sm text-primary hover:underline">
                        Buka
                      </a>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-2 text-xs text-muted-foreground">Tautan lampiran bersifat sementara.</p>
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-border bg-card p-6 sm:p-8">
        <h2 className="font-display text-lg font-semibold">Riwayat komunikasi</h2>
        {comments.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">Belum ada balasan.</p>
        ) : (
          <ul className="mt-5 space-y-4">
            {comments.map((c) => (
              <li key={c.id} className="rounded-xl border border-border bg-background/40 p-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">{c.user_name || (c.user_role === "admin" ? "Tim EGZY" : "Pengadu")}</span>
                  <span>{c.user_role === "admin" ? "Tim EGZY" : "Pengadu"}</span>
                  <span>{formatDateTime(c.created_at)}</span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{plainText(c.message)}</p>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-6 border-t border-border pt-6">
          <ReplyForm action={replyAction} />
        </div>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm text-foreground">{value}</dd>
    </div>
  );
}