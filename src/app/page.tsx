import Link from "next/link";
import {
  CreditCard,
  Cpu,
  GraduationCap,
  Monitor,
  Search,
  Wifi,
  type LucideIcon,
} from "lucide-react";

import { HomeHeroSearch } from "@/components/HomeHeroSearch";
import { SERVICE_CATEGORIES } from "@/lib/ticketConfig";
import { listHomeArticles } from "@/server/articles";

export const dynamic = "force-dynamic";

const SERVICE_ICONS: Record<string, LucideIcon> = {
  Monitor,
  Cpu,
  CreditCard,
  Wifi,
  GraduationCap,
};

const TRUST_ITEMS = [
  { title: "Respons cepat", detail: "5 mnt â€“ 24 jam" },
  { title: "Tim teknis EGZY", detail: "Seninâ€“Sabtu" },
  { title: "Verifikasi aman", detail: "Berbasis izin" },
];

export default async function HomePage() {
  const articles = await listHomeArticles();

  return (
    <div className="mx-auto max-w-6xl px-5">
            <section className="relative overflow-hidden pb-12 pt-14 sm:pt-20">
        <div
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-0 size-72 -translate-x-1/2 rounded-full bg-primary/10 blur-3xl"
        />
        <div className="relative mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-accent px-3 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-accent-foreground">
            <span className="size-1.5 rounded-full bg-primary" />
            System online Â· EGZY Support
          </span>
          <h1 className="mx-auto mt-6 max-w-3xl font-display text-[2.1rem] font-semibold leading-[1.08] sm:text-[2.9rem] lg:text-[3.25rem]">
            Hi, ada yang bisa <span className="text-primary">kami bantu?</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
            Cari panduan pemecahan masalah kiosk, atau ajukan tiket dukungan.
            Tim teknis EGZY menangani kendala perangkat keras, aplikasi,
            integrasi pembayaran, dan jaringan.
          </p>

          <HomeHeroSearch articles={articles} />

          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {TRUST_ITEMS.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-border bg-card p-4"
              >
                <p className="font-display text-sm font-semibold">{item.title}</p>
                <p className="mt-1 font-mono text-[11px] tracking-[0.12em] text-muted-foreground">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-border py-14" aria-labelledby="layanan">
        <p className="eyebrow">Jenis Layanan</p>
        <h2
          id="layanan"
          className="mt-2 font-display text-2xl font-semibold sm:text-3xl"
        >
          Pilih kategori kendala Anda
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Setiap kategori memiliki alur pertanyaan spesifik agar tim teknis
          langsung memahami akar masalah.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {SERVICE_CATEGORIES.map((service) => {
            const Icon = SERVICE_ICONS[service.icon] ?? Monitor;
            return (
              <Link
                key={service.label}
                href={`/submit?service=${encodeURIComponent(service.label)}`}
                className="group flex flex-col rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary/50"
              >
                <span
                  className="grid size-10 place-items-center rounded-xl bg-secondary"
                  style={{ color: service.color }}
                >
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="mt-4 font-display text-sm font-semibold leading-snug">
                  {service.label}
                </span>
                <span className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  {service.description}
                </span>
                <span className="mt-4 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.18em] text-primary">
                  Ajukan tiket
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="py-4">
        <div className="rounded-2xl border border-primary/25 bg-accent/60 p-6 sm:p-8">
          <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <p className="eyebrow">Pelacakan Tiket</p>
              <h2 className="mt-2 font-display text-2xl font-semibold">
                Sudah punya tiket? Pantau progresnya.
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                Masukkan ID tiket (contoh: EGZ-2026-0001) atau email pengadu
                untuk melihat status penanganan terbaru.
              </p>
            </div>
            <form action="/track" method="get" className="flex w-full gap-2 lg:w-auto">
              <label htmlFor="track-code" className="sr-only">
                ID tiket atau email
              </label>
              <input
                id="track-code"
                name="code"
                placeholder="ID tiket atau email"
                className="h-11 w-full rounded-xl border border-input bg-background px-4 text-sm outline-none placeholder:text-muted-foreground focus:border-primary lg:w-64"
              />
              <button
                type="submit"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground"
              >
                <Search className="size-4" aria-hidden />
                Lacak
              </button>
            </form>
          </div>
        </div>
      </section>

      <section className="py-14" aria-labelledby="pengetahuan">
        <p className="eyebrow">Basis Pengetahuan</p>
        <h2
          id="pengetahuan"
          className="mt-2 font-display text-2xl font-semibold sm:text-3xl"
        >
          Selesaikan sendiri lebih cepat
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Sebagian besar kendala kiosk dapat diselesaikan dalam hitungan menit
          dengan panduan yang tepat. Telusuri panduan sebelum mengajukan tiket.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {articles.map((article) => (
            <Link
              key={article.id}
              href={`/knowledge?article=${article.id}`}
              className="flex flex-col rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary/40"
            >
              {article.category ? (
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  {article.category}
                </span>
              ) : null}
              <span className="mt-2 font-display text-[15px] font-semibold leading-snug">
                {article.title}
              </span>
              {article.summary ? (
                <span className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  {article.summary}
                </span>
              ) : null}
            </Link>
          ))}
        </div>

        <Link
          href="/knowledge"
          className="mt-8 inline-flex items-center rounded-full border border-border px-5 py-2.5 text-sm font-medium transition-colors hover:border-primary/50 hover:text-primary"
        >
          Jelajahi semua panduan
        </Link>
      </section>
    </div>
  );
}


