import "server-only";

type BridgeInput = {
  ticketCode: string;
  requesterName: string;
  requesterEmail?: string;
  requesterPhone: string;
  location: string;
  kioskId?: string;
  serviceCategory: string;
  serviceCategoryShort: string;
  subCategory: string;
  description: string;
  supportingLink?: string;
  priority: string;
  lat?: number;
  lng?: number;
  akurasiM?: number;
};

export async function bridgeTicketToInternal(input: BridgeInput): Promise<void> {
  const url = process.env.INTERNAL_INTAKE_URL;
  const token = process.env.INTERNAL_INTAKE_TOKEN;
  if (!url || !token) {
    console.warn("[bridge] INTERNAL_INTAKE_URL/INTERNAL_INTAKE_TOKEN belum diatur; lewati sinkron ke web internal.");
    return;
  }

  const serial = (input.kioskId || "").trim() || "WEB-INTAKE";
  const lines = [
    `[EGZY ${input.ticketCode}]`,
    `Lokasi: ${input.location}`,
    input.kioskId ? `Kiosk ID: ${input.kioskId}` : "Kiosk ID: (tidak diisi / fallback WEB-INTAKE)",
    `Kategori: ${input.serviceCategory} / ${input.subCategory}`,
    `Kontak: ${input.requesterPhone}${input.requesterEmail ? ` / ${input.requesterEmail}` : ""}`,
    input.supportingLink ? `Tautan pendukung: ${input.supportingLink}` : null,
    "",
    "Deskripsi:",
    input.description,
  ].filter((v): v is string => v !== null);

  const payload = {
    external_id: input.ticketCode,
    serial_number: serial,
    jenis_layanan: input.serviceCategoryShort,
    kendala: input.subCategory,
    deskripsi: lines.join("\n"),
    lokasi: input.location,
    prioritas: input.priority,
    pelapor_nama: input.requesterName,
    pelapor_kontak: input.requesterPhone,
    pelapor_email: input.requesterEmail || null,
    lat: typeof input.lat === "number" ? input.lat : null,
    lng: typeof input.lng === "number" ? input.lng : null,
    akurasi_m: typeof input.akurasiM === "number" ? input.akurasiM : null,
    waktu_laporan: new Date().toISOString(),
  };

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json",
      "X-EGZY-INTAKE-TOKEN": token,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Bridge intake gagal: ${res.status} ${body}`);
  }
}
