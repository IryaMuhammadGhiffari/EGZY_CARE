"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Cpu,
  CreditCard,
  GraduationCap,
  MapPin,
  Monitor,
  Upload,
  Wifi,
  X,
  type LucideIcon,
} from "lucide-react";

import { createTicket, type CreateTicketResult } from "@/app/submit/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DEFAULT_PRIORITY,
  PRIORITIES,
  SERVICE_CATEGORIES,
  SUB_CATEGORIES,
  type Priority,
  type ServiceCategory,
} from "@/lib/ticketConfig";
import type { KioskOption } from "@/server/kiosks";

const ICONS: Record<string, LucideIcon> = {
  Monitor,
  Cpu,
  CreditCard,
  Wifi,
  GraduationCap,
};

const STEPS = [
  { number: 1, title: "Jenis kendala", subtitle: "Pilih layanan" },
  { number: 2, title: "Detail masalah", subtitle: "Lokasi & foto" },
  { number: 3, title: "Kontak & kirim", subtitle: "Periksa laporan" },
] as const;

type Attachment = {
  id: string;
  file: File;
};

type Props = {
  defaultName: string;
  defaultEmail: string;
  defaultService?: string;
  kiosks: KioskOption[];
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "application/pdf",
  "text/plain",
  "application/octet-stream",
]);
const ALLOWED_EXT = new Set([".jpg", ".jpeg", ".png", ".pdf", ".log", ".txt"]);

function extOf(name: string): string {
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.slice(i).toLowerCase() : "";
}

function allowedFile(file: File): boolean {
  const ext = extOf(file.name);
  if (ext === ".log" || ext === ".txt") return true;
  return ALLOWED_TYPES.has(file.type) || ALLOWED_EXT.has(ext);
}

function formatTarget(iso: string | null): string {
  if (!iso) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(iso));
}

export function SubmitTicketForm({
  defaultName,
  defaultEmail,
  defaultService,
  kiosks,
}: Props) {
  const initialService = SERVICE_CATEGORIES.find(
    (service) => service.label === defaultService,
  )?.label;

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [serviceCategory, setServiceCategory] = useState<ServiceCategory | "">(
    initialService ?? "",
  );
  const [subCategory, setSubCategory] = useState("");
  const [priority, setPriority] = useState<Priority>(DEFAULT_PRIORITY);
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [kioskId, setKioskId] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [lat, setLat] = useState<number | undefined>();
  const [lng, setLng] = useState<number | undefined>();
  const [akurasiM, setAkurasiM] = useState<number | undefined>();
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [requesterName, setRequesterName] = useState(defaultName);
  const [requesterPhone, setRequesterPhone] = useState("");
  const [requesterEmail, setRequesterEmail] = useState(defaultEmail);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [uploadWarning, setUploadWarning] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<CreateTicketResult | null>(null);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const selectedService = useMemo(
    () => SERVICE_CATEGORIES.find((service) => service.label === serviceCategory),
    [serviceCategory],
  );
  const subOptions = serviceCategory ? SUB_CATEGORIES[serviceCategory] : [];
  const selectedPriority = PRIORITIES.find((item) => item.value === priority)!;

  function clearError(key: string) {
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function onSelectService(label: ServiceCategory) {
    setServiceCategory(label);
    setSubCategory("");
    clearError("service_category");
    clearError("sub_category");
  }

  function onLocationChange(value: string) {
    setLocation(value);
    clearError("location");
    const match = kiosks.find(
      (kiosk) => kiosk.location_name.toLowerCase() === value.toLowerCase(),
    );
    if (match) setKioskId(match.kiosk_code);
  }

  function onPickFiles(files: FileList | null) {
    if (!files) return;
    const next: Attachment[] = [];
    const nextErrors: string[] = [];
    for (const file of Array.from(files)) {
      if (attachments.length + next.length >= 6) break;
      if (file.size > MAX_BYTES) {
        nextErrors.push(`"${file.name}" melebihi 10MB.`);
        continue;
      }
      if (!allowedFile(file)) {
        nextErrors.push(
          `Format "${file.name}" tidak didukung. Gunakan JPG, PNG, PDF, atau file LOG.`,
        );
        continue;
      }
      next.push({ id: `${Date.now()}-${Math.random()}`, file });
    }
    if (nextErrors.length) {
      setErrors((prev) => ({ ...prev, attachments: nextErrors[0] }));
    } else {
      clearError("attachments");
    }
    setAttachments((prev) => [...prev, ...next].slice(0, 6));
    if (fileRef.current) fileRef.current.value = "";
  }

  function removeAttachment(id: string) {
    setAttachments((prev) => prev.filter((item) => item.id !== id));
  }

  function useLocation() {
    setGeoStatus(null);
    if (!navigator.geolocation) {
      setGeoStatus("Peramban tidak mendukung lokasi. Anda tetap bisa mengirim tiket.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLat(Math.round(position.coords.latitude * 100000) / 100000);
        setLng(Math.round(position.coords.longitude * 100000) / 100000);
        setAkurasiM(Math.round(position.coords.accuracy));
        setGeoStatus("Lokasi ditambahkan.");
      },
      () => {
        setGeoStatus(
          "Lokasi tidak bisa diambil. Anda tetap bisa mengirim tiket.",
        );
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  function validateStep(current: 1 | 2 | 3): boolean {
    const next: Record<string, string> = {};
    if (current === 1) {
      if (!serviceCategory) next.service_category = "Pilih jenis layanan.";
      if (!subCategory) next.sub_category = "Pilih kendala spesifik.";
    }
    if (current === 2) {
      if (description.trim().length < 10)
        next.description = "Tuliskan kendala minimal 10 karakter.";
      if (!location.trim()) next.location = "Lokasi kiosk wajib diisi.";
    }
    if (current === 3) {
      if (!requesterName.trim()) next.requester_name = "Nama wajib diisi.";
      if (!requesterPhone.trim())
        next.requester_phone = "Nomor WhatsApp wajib diisi.";
      if (!EMAIL_RE.test(requesterEmail.trim()))
        next.requester_email = "Masukkan email yang valid.";
      if (!consent)
        next.consent =
          "Centang persetujuan di atas sebelum mengirim tiket.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function goNext() {
    if (validateStep(step)) setStep((current) => (current < 3 ? ((current + 1) as 2 | 3) : current));
  }
  function goBack() {
    setStep((current) => (current > 1 ? ((current - 1) as 1 | 2) : current));
  }

  async function onSubmit() {
    if (!validateStep(3) || !serviceCategory) return;
    setSubmitting(true);
    setSubmitError(null);
    setUploadWarning(null);

    const response = await createTicket({
      service_category: serviceCategory,
      sub_category: subCategory,
      priority,
      description: description.trim(),
      location: location.trim(),
      kiosk_id: kioskId.trim() || undefined,
      requester_name: requesterName.trim(),
      requester_phone: requesterPhone.trim(),
      requester_email: requesterEmail.trim(),
      consent: true,
      lat,
      lng,
      akurasi_m: akurasiM,
      attachments: attachments.map((item) => ({
        fileName: item.file.name,
        fileType: item.file.type || "application/octet-stream",
        fileSize: item.file.size,
      })),
    });

    if (!response.ok) {
      setSubmitting(false);
      setSubmitError(response.error || "Gagal mengirim tiket.");
      if (response.fieldErrors) setErrors(response.fieldErrors);
      return;
    }

    const failed: string[] = [];
    // Upload by index to keep mapping deterministic.
    for (let i = 0; i < response.data.uploads.length; i++) {
      const upload = response.data.uploads[i];
      const item = attachments[i];
      if (!item) continue;
      try {
        const res = await fetch(upload.uploadUrl, {
          method: upload.method,
          headers: upload.headers,
          body: item.file,
        });
        if (!res.ok) throw new Error("upload failed");
      } catch {
        failed.push(item.file.name);
      }
    }

    setSubmitting(false);
    if (failed.length > 0) {
      setUploadWarning(
        `Tiket tersimpan, tetapi ${failed
          .map((name) => `Gagal mengunggah "${name}". Coba lagi.`)
          .join(" ")}`,
      );
    }
    setResult(response.data);
  }

  async function copyCode() {
    if (!result) return;
    await navigator.clipboard.writeText(result.ticket_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  function resetForm() {
    setStep(1);
    setServiceCategory("");
    setSubCategory("");
    setPriority(DEFAULT_PRIORITY);
    setDescription("");
    setLocation("");
    setKioskId("");
    setAttachments([]);
    setLat(undefined);
    setLng(undefined);
    setAkurasiM(undefined);
    setGeoStatus(null);
    setRequesterPhone("");
    setConsent(false);
    setErrors({});
    setSubmitError(null);
    setUploadWarning(null);
    setResult(null);
  }

  if (result) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
        <div className="mx-auto max-w-2xl text-center">
          <div className="mx-auto grid size-12 place-items-center rounded-full bg-accent text-primary">
            <Check className="size-6" />
          </div>
          <h2 className="mt-5 font-display text-2xl font-semibold">
            Laporan Anda sudah masuk
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Tim support EGZY akan memeriksa laporan ini dan menghubungi Anda
            lewat WhatsApp atau email. Simpan kode tiket di bawah untuk
            memantau perkembangannya.
          </p>
        </div>

        <dl className="mx-auto mt-8 max-w-2xl space-y-4 rounded-2xl border border-border bg-background p-5">
          <div>
            <dt className="eyebrow">Kode tiket Anda</dt>
            <dd className="mt-2 flex items-center gap-3">
              <span className="font-mono text-2xl font-semibold text-primary">
                {result.ticket_code}
              </span>
              <button
                type="button"
                onClick={copyCode}
                className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
              >
                <Copy className="size-3.5" />
                {copied ? "Kode tersalin" : "Salin"}
              </button>
            </dd>
          </div>
          <div>
            <dt className="eyebrow">Judul</dt>
            <dd className="mt-1 text-sm">{result.subject}</dd>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="eyebrow">Prioritas</dt>
              <dd className="mt-1 text-sm">{result.priority}</dd>
            </div>
            <div>
              <dt className="eyebrow">Target respons</dt>
              <dd className="mt-1 text-sm">{formatTarget(result.sla_due_at)}</dd>
            </div>
          </div>
        </dl>

        {uploadWarning ? (
          <p className="mx-auto mt-4 max-w-2xl text-sm text-amber-400">
            {uploadWarning}
          </p>
        ) : null}

        <div className="mx-auto mt-8 flex max-w-2xl flex-wrap gap-3">
          <Button asChild className="rounded-full">
            <Link href={`/tickets/${result.id}`}>Lihat detail tiket</Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            className="rounded-full"
            onClick={resetForm}
          >
            Buat tiket lain
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-card p-5">
        <ol className="grid gap-4 sm:grid-cols-3">
          {STEPS.map((item) => {
            const active = item.number === step;
            const done = item.number < step;
            return (
              <li key={item.number} className="flex items-center gap-3">
                <span
                  className={`grid size-9 shrink-0 place-items-center rounded-full border font-mono text-sm ${
                    active || done
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-secondary text-muted-foreground"
                  }`}
                >
                  {done ? <Check className="size-4" /> : item.number}
                </span>
                <span>
                  <span className={`block text-sm font-medium ${active ? "text-foreground" : "text-muted-foreground"}`}>
                    {item.title}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {item.subtitle}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
        <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-secondary">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${(step / 3) * 100}%` }}
          />
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-5 sm:p-7">
        {step === 1 ? (
          <div className="space-y-8">
            <div>
              <p className="text-sm text-muted-foreground">
                Pilih kategori yang paling dekat dengan masalah yang Anda temui.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
                {SERVICE_CATEGORIES.map((service) => {
                  const Icon = ICONS[service.icon] ?? Monitor;
                  const active = service.label === serviceCategory;
                  return (
                    <button
                      key={service.label}
                      type="button"
                      onClick={() => onSelectService(service.label)}
                      className={`flex flex-col items-start rounded-2xl border p-4 text-left transition-colors ${
                        active
                          ? "border-primary bg-accent"
                          : "border-border bg-background hover:border-primary/40"
                      }`}
                    >
                      <span
                        className="grid size-9 place-items-center rounded-xl bg-secondary"
                        style={{ color: service.color }}
                      >
                        <Icon className="size-4" />
                      </span>
                      <span className="mt-3 font-display text-sm font-semibold leading-snug">
                        {service.short}
                      </span>
                    </button>
                  );
                })}
              </div>
              {errors.service_category ? (
                <p className="mt-2 text-sm text-destructive">{errors.service_category}</p>
              ) : null}
              {selectedService ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  {selectedService.label} — {selectedService.description}
                </p>
              ) : null}
            </div>

            <div>
              <p className="text-sm font-medium">Kendala spesifik</p>
              {serviceCategory ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {subOptions.map((option) => {
                    const active = option === subCategory;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => {
                          setSubCategory(option);
                          clearError("sub_category");
                        }}
                        className={`rounded-full border px-3 py-2 text-sm transition-colors ${
                          active
                            ? "border-primary bg-accent text-foreground"
                            : "border-border bg-background text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">
                  Pilih jenis layanan di atas untuk melihat daftar kendala.
                </p>
              )}
              {errors.sub_category ? (
                <p className="mt-2 text-sm text-destructive">{errors.sub_category}</p>
              ) : null}
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                Pilih satu kendala yang paling sesuai. Kalau tidak ada yang
                persis sama, pilih yang paling dekat — detailnya bisa Anda
                tulis di langkah berikutnya.
              </p>
            </div>

            <div>
              <p className="text-sm font-medium">Seberapa besar gangguannya?</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Ini menentukan target respons tim support. Bila ragu, biarkan
                Medium.
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {PRIORITIES.map((item) => {
                  const active = item.value === priority;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setPriority(item.value)}
                      className={`rounded-2xl border p-4 text-left ${
                        active ? "border-primary bg-accent" : "border-border bg-background"
                      }`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-semibold">
                          {item.value}
                        </span>
                        <span
                          className="size-2.5 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                      </span>
                      <span className="mt-2 block text-xs text-muted-foreground">
                        {item.hint}
                      </span>
                      <span className="mt-3 block font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                        Respons {item.slaLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-6">
            <div>
              <label htmlFor="description" className="text-sm font-medium">
                Detail kendala
              </label>
              <textarea
                id="description"
                rows={5}
                maxLength={1200}
                value={description}
                onChange={(event) => {
                  setDescription(event.target.value);
                  clearError("description");
                }}
                placeholder="Contoh: printer tidak mengeluarkan struk setelah pembayaran QRIS, layar menampilkan pesan error."
                className="mt-1.5 w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/30"
              />
              <div className="mt-1.5 flex items-start justify-between gap-3">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Tulis apa yang terlihat: pesan error, kapan mulai terjadi, dan
                  apa yang sudah dicoba. Dua sampai tiga kalimat sudah cukup.
                </p>
                <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                  {description.length}/1200
                </span>
              </div>
              {errors.description ? (
                <p className="mt-2 text-sm text-destructive">{errors.description}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="location" className="text-sm font-medium">
                Lokasi / instansi
              </label>
              <Input
                id="location"
                list="kiosk-locations"
                value={location}
                onChange={(event) => onLocationChange(event.target.value)}
                placeholder="Contoh: Bapenda Sumatera Barat"
                className="mt-1.5"
              />
              <datalist id="kiosk-locations">
                {kiosks.map((kiosk) => (
                  <option key={kiosk.kiosk_code} value={kiosk.location_name} />
                ))}
              </datalist>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Ketik nama instansi, lalu pilih dari daftar yang muncul.
              </p>
              {errors.location ? (
                <p className="mt-2 text-sm text-destructive">{errors.location}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="kiosk_id" className="text-sm font-medium">
                ID kiosk
              </label>
              <Input
                id="kiosk_id"
                value={kioskId}
                onChange={(event) => setKioskId(event.target.value)}
                placeholder="EGZ-KSK-0101"
                className="mt-1.5"
              />
              <p className="mt-1.5 text-xs text-muted-foreground">
                Terisi otomatis bila lokasi dipilih dari daftar. Boleh dikosongkan.
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">
                    Foto atau bukti pendukung (opsional)
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Foto layar error atau struk sangat membantu mempercepat
                    perbaikan. Maksimal 10MB per berkas, format JPG, PNG, PDF,
                    atau LOG.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="shrink-0 rounded-full"
                  onClick={() => fileRef.current?.click()}
                  disabled={attachments.length >= 6}
                >
                  <Upload className="mr-2 size-4" />
                  Tambahkan foto
                </Button>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept=".jpg,.jpeg,.png,.pdf,.log,.txt,image/jpeg,image/png,application/pdf,text/plain"
                multiple
                className="hidden"
                onChange={(event) => onPickFiles(event.target.files)}
              />
              {attachments.length > 0 ? (
                <ul className="mt-4 space-y-2">
                  {attachments.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background px-3 py-2 text-sm"
                    >
                      <span className="truncate">{item.file.name}</span>
                      <button
                        type="button"
                        onClick={() => removeAttachment(item.id)}
                        className="shrink-0 text-muted-foreground hover:text-foreground"
                        aria-label={`Hapus ${item.file.name}`}
                      >
                        <X className="size-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              {errors.attachments ? (
                <p className="mt-2 text-sm text-destructive">{errors.attachments}</p>
              ) : null}
            </div>

            <div>
              <Button
                type="button"
                variant="outline"
                className="rounded-full"
                onClick={useLocation}
              >
                <MapPin className="mr-2 size-4" />
                Gunakan lokasi saya
              </Button>
              <p className="mt-2 text-xs text-muted-foreground">
                Lokasi hanya dipakai untuk memetakan kendala.
              </p>
              {geoStatus ? (
                <p className="mt-2 text-xs text-muted-foreground">{geoStatus}</p>
              ) : null}
              {lat !== undefined && lng !== undefined ? (
                <div className="mt-3 overflow-hidden rounded-xl border border-border bg-background/40">
                  <iframe
                    title="Peta lokasi terpilih"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="block aspect-[16/10] w-full border-0"
                    src={'https://www.openstreetmap.org/export/embed.html?bbox=' + (Number(lng)-0.01) + '%2C' + (Number(lat)-0.01) + '%2C' + (Number(lng)+0.01) + '%2C' + (Number(lat)+0.01) + '&layer=mapnik&marker=' + Number(lat) + '%2C' + Number(lng)}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-3 py-2 text-[11px] text-muted-foreground">
                    <span className="font-mono">{lat}, {lng}{akurasiM ? ` (akurasi ${akurasiM} m)` : ""}</span>
                    <a href={'https://www.google.com/maps?q=' + lat + ',' + lng} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-4">Buka di Google Maps</a>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-6">
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="requester_name" className="text-sm font-medium">
                  Nama lengkap
                </label>
                <Input
                  id="requester_name"
                  value={requesterName}
                  onChange={(event) => {
                    setRequesterName(event.target.value);
                    clearError("requester_name");
                  }}
                  className="mt-1.5"
                />
                {errors.requester_name ? (
                  <p className="mt-2 text-sm text-destructive">{errors.requester_name}</p>
                ) : null}
              </div>
              <div>
                <label htmlFor="requester_phone" className="text-sm font-medium">
                  Nomor WhatsApp
                </label>
                <Input
                  id="requester_phone"
                  type="tel"
                  value={requesterPhone}
                  onChange={(event) => {
                    setRequesterPhone(event.target.value);
                    clearError("requester_phone");
                  }}
                  placeholder="08xx xxxx xxxx"
                  className="mt-1.5"
                />
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Tim support memakai nomor ini untuk konfirmasi cepat.
                </p>
                {errors.requester_phone ? (
                  <p className="mt-2 text-sm text-destructive">{errors.requester_phone}</p>
                ) : null}
              </div>
              <div>
                <label htmlFor="requester_email" className="text-sm font-medium">
                  Email
                </label>
                <Input
                  id="requester_email"
                  type="email"
                  value={requesterEmail}
                  onChange={(event) => {
                    setRequesterEmail(event.target.value);
                    clearError("requester_email");
                  }}
                  placeholder="nama@instansi.go.id"
                  className="mt-1.5"
                />
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Setiap perubahan status tiket dikirim ke alamat ini.
                </p>
                {errors.requester_email ? (
                  <p className="mt-2 text-sm text-destructive">{errors.requester_email}</p>
                ) : null}
              </div>
            </div>

            <label className="flex items-start gap-3 rounded-xl border border-border bg-background p-4 text-sm">
              <input
                type="checkbox"
                checked={consent}
                onChange={(event) => {
                  setConsent(event.target.checked);
                  clearError("consent");
                }}
                className="mt-0.5 size-4 accent-[#31f68d]"
              />
              <span>
                Data yang saya kirim sudah benar, dan saya mengizinkan tim EGZY
                menghubungi saya serta memeriksa perangkat dari jarak jauh bila
                diperlukan.
              </span>
            </label>
            {errors.consent ? (
              <p className="text-sm text-destructive">{errors.consent}</p>
            ) : null}

            <div className="rounded-2xl border border-border bg-background p-5">
              <h2 className="font-display text-base font-semibold">
                Ringkasan laporan Anda
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Periksa sebentar. Kalau ada yang keliru, klik Kembali untuk
                mengubahnya.
              </p>
              <dl className="mt-5 space-y-3 text-sm">
                <SummaryRow label="Jenis layanan" value={serviceCategory || "-"} />
                <SummaryRow label="Kendala" value={subCategory || "-"} />
                <SummaryRow
                  label="Lokasi"
                  value={location ? (kioskId ? `${location} · ${kioskId}` : location) : "-"}
                />
                <SummaryRow
                  label="Prioritas"
                  value={`${priority} · respons ${selectedPriority.slaLabel}`}
                />
                <SummaryRow label="Lampiran" value={`${attachments.length} berkas`} />
                <div>
                  <dt className="text-muted-foreground">Deskripsi</dt>
                  <dd className="mt-1 whitespace-pre-wrap text-foreground">
                    {description.trim() || "-"}
                  </dd>
                </div>
              </dl>
            </div>

            {submitError ? (
              <p className="text-sm text-destructive">{submitError}</p>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="flex items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          className="rounded-full"
          onClick={goBack}
          disabled={step === 1 || submitting}
        >
          <ChevronLeft className="mr-1 size-4" />
          Kembali
        </Button>

        {step < 3 ? (
          <Button type="button" className="rounded-full" onClick={goNext}>
            Lanjut
            <ChevronRight className="ml-1 size-4" />
          </Button>
        ) : (
          <Button
            type="button"
            className="rounded-full"
            onClick={onSubmit}
            disabled={submitting}
          >
            {submitting ? "Mengirim tiket…" : "Kirim laporan"}
          </Button>
        )}
      </div>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[160px_1fr]">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-foreground">{value}</dd>
    </div>
  );
}
