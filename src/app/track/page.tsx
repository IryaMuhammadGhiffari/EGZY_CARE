import Link from "next/link";
import { Search } from "lucide-react";

import { PriorityBadge } from "@/components/PriorityBadge";
import { StatusBadge } from "@/components/StatusBadge";
import { formatRelative, slaState } from "@/lib/format";
import { listMyTickets } from "@/server/tickets";

export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;
function first(v: string | string[] | undefined) { return Array.isArray(v) ? v[0] : v; }

const PROGRESS = ["Open", "In Progress", "Resolved", "Closed"] as const;
function progressIndex(status: string): number {
  if (status === "Pending Vendor") return 1;
  const idx = PROGRESS.indexOf(status as (typeof PROGRESS)[number]);
  return idx >= 0 ? idx : 0;
}

export default async function TrackPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const code = (first(params.code) ?? "").trim();
  const tickets = await listMyTickets(code || undefined);

  return (
    <div className="mx-auto max-w-4xl px-5 py-12">
      <div className="mx-auto max-w-2xl text-center">
        <p className="eyebrow">Pelacakan</p>
        <h1 className="mt-3 font-display text-2xl font-semibold sm:text-3xl">Cek status tiket</h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
          Masukkan kode tiket (contoh: <span className="font-mono text-foreground/80">EGZ-2026-0001</span>) atau email yang dipakai saat mengajukan laporan.
        </p>
      </div>

      <form action="/track" method="get" className="mx-auto mt-8 flex max-w-xl flex-col gap-3 sm:flex-row">
        <label htmlFor="code" className="sr-only">Kode tiket atau email</label>
        <input
          id="code"
          name="code"
          defaultValue={code}
          placeholder="Kode tiket atau email"
          className="h-12 w-full rounded-xl border border-input bg-background px-4 text-sm outline-none placeholder:text-muted-foreground focus:border-primary"
        />
        <button type="submit" className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90">
          <Search className="size-4" aria-hidden />
          Cari tiket
        </button>
      </form>

      <div className="mt-10 space-y-4">
        {tickets.length === 0 ? (
          <EmptyState hasQuery={Boolean(code)} />
        ) : (
          tickets.map((ticket) => {
            const idx = progressIndex(ticket.status);
            const sla = slaState(ticket.sla_due_at, ticket.status);
            return (
              <Link
                key={ticket.id}
                href={`/tickets/${ticket.id}`}
                className="block rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary/40"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs tracking-[0.14em] text-muted-foreground">{ticket.ticket_code}</p>
                    <h2 className="mt-2 font-display text-lg font-semibold text-foreground">{ticket.subject}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">{ticket.service_category} · {ticket.location}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={ticket.status} />
                    <PriorityBadge priority={ticket.priority} />
                  </div>
                </div>

                <div className="mt-5">
                  <div className="flex items-center gap-2">
                    {PROGRESS.map((step, i) => (
                      <div key={step} className="flex flex-1 items-center gap-2">
                        <div className={`size-2.5 rounded-full ${i <= idx ? "bg-primary" : "bg-[#2A2A2A]"}`} />
                        {i < PROGRESS.length - 1 ? <div className={`h-px flex-1 ${i < idx ? "bg-primary/60" : "bg-[#2A2A2A]"}`} /> : null}
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 flex justify-between text-[10px] font-mono uppercase tracking-[0.12em] text-muted-foreground">
                    {PROGRESS.map((step) => <span key={step}>{step}</span>)}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span>Dibuat {formatRelative(ticket.created_at)}</span>
                  <span>Diperbarui {formatDateTime(ticket.updated_at)}</span>
                  {sla && ticket.status !== "Resolved" && ticket.status !== "Closed" ? (
                    <span className="text-primary">{sla}</span>
                  ) : null}
                </div>
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}

function formatDateTime(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(d);
}

function EmptyState({ hasQuery }: { hasQuery: boolean }) {
  return (
    <div className="rounded-2xl border border-border bg-card px-6 py-10 text-center">
      <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-secondary">
        <Search className="size-5 text-muted-foreground" aria-hidden />
      </div>
      <h2 className="font-display text-lg font-semibold">
        {hasQuery ? "Tiket tidak ditemukan" : "Belum ada pencarian"}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
        {hasQuery
          ? "Periksa kembali kode tiket atau email Anda, lalu coba lagi."
          : "Masukkan kode tiket atau email di atas untuk melihat status laporan Anda."}
      </p>
      {!hasQuery ? (
        <Link href="/submit" className="mt-5 inline-flex rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-secondary">
          Buat tiket baru
        </Link>
      ) : null}
    </div>
  );
}
