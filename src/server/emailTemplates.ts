function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDateTimeId(value: Date | string | null | undefined): string {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(d);
}

type Row = { label: string; value: string | null | undefined };

function rowsHtml(rows: Row[]): string {
  const visible = rows.filter((r) => (r.value ?? "").toString().trim() !== "");
  if (visible.length === 0) return "";
  const trs = visible
    .map(
      (r) => `
        <tr>
          <td style="padding:10px 0;color:#64748b;font-size:13px;vertical-align:top;width:180px;">${escapeHtml(r.label)}</td>
          <td style="padding:10px 0;color:#0f172a;font-size:13px;font-weight:700;vertical-align:top;">${escapeHtml(String(r.value))}</td>
        </tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-top:20px;">${trs}</table>`;
}

function shellHtml(opts: { title: string; intro: string; body: string; footer: string }): string {
  return `<!doctype html>
<html lang="id">
  <body style="margin:0;padding:24px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
    <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
      <div style="padding:28px 28px 8px 28px;">
        <p style="margin:0 0 14px 0;font-size:11px;letter-spacing:0.22em;color:#64748b;text-transform:uppercase;">EGZY SUPPORT CENTER</p>
        <h1 style="margin:0;font-size:22px;line-height:1.3;color:#0f172a;">${escapeHtml(opts.title)}</h1>
        <p style="margin:16px 0 0 0;font-size:14px;line-height:1.7;color:#475569;">${escapeHtml(opts.intro)}</p>
        ${opts.body}
      </div>
      <div style="padding:20px 28px 28px 28px;">
        <p style="margin:0;font-size:12px;line-height:1.7;color:#64748b;">${escapeHtml(opts.footer)}</p>
      </div>
    </div>
  </body>
</html>`;
}

export type TicketReceivedMailInput = {
  to: string;
  ticket_code: string;
  requester_name: string;
  location: string;
  service_category: string;
  sub_category: string;
  priority: string;
  sla_due_at: string | Date | null;
  subject: string;
};

export function buildTicketReceivedMail(input: TicketReceivedMailInput): { to: string; subject: string; html: string; text: string } {
  const subject = `[${input.ticket_code}] Tiket dukungan EGZY diterima`;
  const title = "Tiket dukungan Anda telah kami terima";
  const intro = `Halo ${input.requester_name}, laporan kendala Anda sudah masuk ke antrean tim Support EGZY. Simpan kode tiket berikut untuk memantau progres penanganan.`;
  const body = rowsHtml([
    { label: "Kode tiket", value: input.ticket_code },
    { label: "Lokasi / Instansi", value: input.location },
    { label: "Jenis layanan", value: `${input.service_category} — ${input.sub_category}` },
    { label: "Prioritas", value: input.priority },
    { label: "Target respons", value: formatDateTimeId(input.sla_due_at) },
    { label: "Judul kendala", value: input.subject },
  ]);
  const footer = "Anda dapat memantau status tiket kapan saja melalui halaman Cek Status Tiket di EGZY Support Center. Mohon jangan membalas email ini.";
  const text = [
    "EGZY SUPPORT CENTER",
    "",
    title,
    "",
    intro,
    "",
    `Kode tiket: ${input.ticket_code}`,
    `Lokasi / Instansi: ${input.location}`,
    `Jenis layanan: ${input.service_category} — ${input.sub_category}`,
    `Prioritas: ${input.priority}`,
    `Target respons: ${formatDateTimeId(input.sla_due_at) || "-"}`,
    `Judul kendala: ${input.subject}`,
    "",
    footer,
  ].join("\n");
  return { to: input.to, subject, html: shellHtml({ title, intro, body, footer }), text };
}

export type TicketUpdateMailInput = {
  to: string;
  ticket_code: string;
  requester_name: string;
  subject: string;
  status: string;
  priority: string;
  assigned_agent_name: string | null | undefined;
  note?: string | null;
};

export function buildTicketUpdateMail(input: TicketUpdateMailInput): { to: string; subject: string; html: string; text: string } {
  const subject = `[${input.ticket_code}] ${input.status} — EGZY Support`;
  const title = `Pembaruan tiket ${input.ticket_code}: ${input.status}`;
  const intro = `Halo ${input.requester_name}, ada pembaruan pada tiket dukungan Anda. Berikut ringkasan status terbaru.`;
  const note = (input.note ?? "").trim();
  const noteHtml = note
    ? `
      <div style="margin-top:20px;padding:16px 18px;background:#f0fdf4;border-left:3px solid #16a34a;border-radius:8px;">
        <p style="margin:0 0 8px 0;font-size:13px;font-weight:700;color:#15803d;">Catatan tim support</p>
        <p style="margin:0;font-size:13px;line-height:1.7;color:#14532d;white-space:pre-wrap;">${escapeHtml(note)}</p>
      </div>`
    : "";
  const body = rowsHtml([
    { label: "Kode tiket", value: input.ticket_code },
    { label: "Judul kendala", value: input.subject },
    { label: "Status", value: input.status },
    { label: "Prioritas", value: input.priority },
    { label: "Agen penanggung jawab", value: input.assigned_agent_name || "Belum ditugaskan" },
  ]) + noteHtml;
  const footer = "Buka EGZY Support Center dan masuk ke halaman Cek Status Tiket untuk melihat riwayat penanganan lengkap.";
  const text = [
    "EGZY SUPPORT CENTER",
    "",
    title,
    "",
    intro,
    "",
    `Kode tiket: ${input.ticket_code}`,
    `Judul kendala: ${input.subject}`,
    `Status: ${input.status}`,
    `Prioritas: ${input.priority}`,
    `Agen penanggung jawab: ${input.assigned_agent_name || "Belum ditugaskan"}`,
    ...(note ? ["", "Catatan tim support:", note] : []),
    "",
    footer,
  ].join("\n");
  return { to: input.to, subject, html: shellHtml({ title, intro, body, footer }), text };
}
