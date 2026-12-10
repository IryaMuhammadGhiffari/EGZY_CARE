"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import type { AdminTicketRow, AgentOption } from "@/server/dashboard";
import { listTicketAttachmentsForAdmin, listTicketCommentsForAdmin, resolveTicketAction, updateTicketAction, type AdminComment } from "@/app/dashboard/actions";
import { filterTickets, formatDurationMs, perJenis, pointKey, ringkasan, titikLokasi, topKendala, trenBulanan, type DashboardFilters } from "@/lib/analytics";
import { SERVICE_CATEGORIES, TICKET_STATUSES, PRIORITIES } from "@/lib/ticketConfig";
import { slaState, plainText } from "@/lib/format";
import { StatusBadge } from "@/components/StatusBadge";
import { PriorityBadge } from "@/components/PriorityBadge";
import { TicketMapClient } from "@/components/TicketMapClient";

type Props = { initialTickets: AdminTicketRow[]; agents: AgentOption[] };

const STATUS_OPTIONS = ["Semua status", ...TICKET_STATUSES.map((s) => s.value)];
const PRIORITY_OPTIONS = ["Semua prioritas", ...PRIORITIES.map((p) => p.value)];
const SERVICE_OPTIONS = ["Semua layanan", ...SERVICE_CATEGORIES.map((s) => s.label)];

function monthNow() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
function fmtDate(v: string | null | undefined) {
  if (!v) return "-";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(d);
}
function csvEscape(v: unknown) {
  const s = String(v ?? "");
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function DashboardClient({ initialTickets, agents }: Props) {
  const router = useRouter();
  const [filters, setFilters] = useState<DashboardFilters>({ month: monthNow(), status: "Semua status", priority: "Semua prioritas", service: "Semua layanan", location: "Semua lokasi", q: "" });
  const [visibleCount, setVisibleCount] = useState(25);
  const [selected, setSelected] = useState<AdminTicketRow | null>(null);
  const [comments, setComments] = useState<AdminComment[]>([]);
  const [attachments, setAttachments] = useState<{ id: string; file_name: string | null; url: string }[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const locations = useMemo(() => ["Semua lokasi", ...Array.from(new Set(initialTickets.map((t) => t.location))).sort((a, b) => a.localeCompare(b, "id"))], [initialTickets]);
  const filtered = useMemo(() => filterTickets(initialTickets, filters), [initialTickets, filters]);
  const summary = useMemo(() => ringkasan(filtered), [filtered]);
  const byType = useMemo(() => perJenis(filtered), [filtered]);
  const topIssues = useMemo(() => topKendala(filtered, 5), [filtered]);
  const trend = useMemo(() => trenBulanan(initialTickets, new Date(), 6), [initialTickets]);
  const { points, missing } = useMemo(() => titikLokasi(filtered), [filtered]);
  const visible = filtered.slice(0, visibleCount);

  async function openTicket(t: AdminTicketRow) {
    setSelected(t);
    setSaveMsg(null);
    setSaveErr(null);
    setLoadingDetail(true);
    try {
      const [c, a] = await Promise.all([listTicketCommentsForAdmin(t.id), listTicketAttachmentsForAdmin(t.id)]);
      setComments(c);
      setAttachments(a.map((x) => ({ id: x.id, file_name: x.file_name, url: x.url })));
    } finally {
      setLoadingDetail(false);
    }
  }

  function onPointSelect(key: string) {
    setFilters((f) => ({ ...f, point: f.point === key ? undefined : key }));
  }

  function exportCsv() {
    const month = filters.month || monthNow();
    const rows = filterTickets(initialTickets, { ...filters, point: undefined }).filter((t) => {
      // month already in filters; but export should follow selected month
      return true;
    });
    const header = ["Kode", "Dibuat", "Pengadu", "Email", "Lokasi", "Layanan", "Sub Kategori", "Subjek", "Prioritas", "Status", "Agen", "SLA Due", "Resolved At"];
    const lines = [header.join(",")].concat(rows.map((t) => [t.ticket_code, t.created_at, t.requester_name, t.requester_email, t.location, t.service_category, t.sub_category, t.subject, t.priority, t.status, t.assigned_agent_name, t.sla_due_at, t.resolved_at].map(csvEscape).join(",")));
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `tiket-${month}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function printPage() { window.print(); }

  async function onResolve(id: string) {
    startTransition(async () => {
      const res = await resolveTicketAction(id);
      if (!res.ok) { alert(res.error); return; }
      router.refresh();
    });
  }

  return (
    <div className="mx-auto max-w-7xl px-5 py-10">
      <div className="no-print">
        <p className="eyebrow">Support Operations</p>
        <h1 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">Ringkasan tiket</h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          Pantau beban kerja, SLA respons, dan progres kendala kiosk. Klik satu tiket untuk membalas, mengubah status, dan menugaskan agen.
        </p>
      </div>

      {/* 1. Cards */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5 no-print">
        <CardStat label="Open" value={summary.open} hint="Baru masuk" />
        <CardStat label="In Progress" value={summary.inProgress} hint="Dikerjakan" />
        <CardStat label="Pending Vendor" value={summary.pendingVendor} hint="Menunggu pihak ketiga" />
        <CardStat label="Resolved" value={summary.resolved} hint="Menunggu konfirmasi" />
        <CardStat label="SLA terlampaui" value={summary.overdue} hint="Perlu perhatian" danger={summary.overdue > 0} />
      </div>

      {/* 2. Filters */}
      <div className="mt-8 grid gap-3 rounded-2xl border border-border bg-card p-4 md:grid-cols-6 no-print">
        <input type="month" value={filters.month || ""} onChange={(e) => setFilters((f) => ({ ...f, month: e.target.value }))} className="h-10 rounded-xl border border-input bg-background px-3 text-sm" aria-label="Bulan" />
        <select value={filters.status || "Semua status"} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))} className="h-10 rounded-xl border border-input bg-background px-3 text-sm">{STATUS_OPTIONS.map((o) => <option key={o}>{o}</option>)}</select>
        <select value={filters.priority || "Semua prioritas"} onChange={(e) => setFilters((f) => ({ ...f, priority: e.target.value }))} className="h-10 rounded-xl border border-input bg-background px-3 text-sm">{PRIORITY_OPTIONS.map((o) => <option key={o}>{o}</option>)}</select>
        <select value={filters.service || "Semua layanan"} onChange={(e) => setFilters((f) => ({ ...f, service: e.target.value }))} className="h-10 rounded-xl border border-input bg-background px-3 text-sm">{SERVICE_OPTIONS.map((o) => <option key={o}>{o}</option>)}</select>
        <select value={filters.location || "Semua lokasi"} onChange={(e) => setFilters((f) => ({ ...f, location: e.target.value }))} className="h-10 rounded-xl border border-input bg-background px-3 text-sm">{locations.map((o) => <option key={o}>{o}</option>)}</select>
        <input value={filters.q || ""} onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))} placeholder="Cari kode tiket, judul, pengadu, atau lokasi…" className="h-10 rounded-xl border border-input bg-background px-3 text-sm md:col-span-1" />
      </div>

      {/* 3. Analytics numbers */}
      <div className="mt-6 grid gap-4 sm:grid-cols-4 no-print">
        <MiniStat label="Total tiket" value={String(summary.total)} />
        <MiniStat label="Belum selesai" value={String(summary.belumSelesai)} />
        <MiniStat label="Selesai" value={String(summary.selesai)} />
        <MiniStat label="Rata-rata waktu selesai" value={formatDurationMs(summary.avgResolutionMs)} />
      </div>

      {/* 4. Charts */}
      <div className="mt-8 grid gap-4 lg:grid-cols-3 no-print">
        <ChartCard title="Per jenis layanan">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byType} layout="vertical" margin={{ left: 10, right: 10, top: 8, bottom: 8 }}>
                <CartesianGrid stroke="#1f1f1f" horizontal={false} />
                <XAxis type="number" allowDecimals={false} stroke="#8A8A8A" />
                <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11 }} stroke="#8A8A8A" />
                <Tooltip formatter={(v) => [`${v} tiket`, "Jumlah"]} contentStyle={{ background: "#141414", border: "1px solid #1F1F1F", color: "#EDEDED" }} />
                <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                  {byType.map((entry) => {
                    const c = SERVICE_CATEGORIES.find((s) => s.label === entry.name)?.color ?? "#2EF08A";
                    return <Cell key={entry.name} fill={c} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
        <ChartCard title="Kendala terbanyak">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topIssues} layout="vertical" margin={{ left: 10, right: 10, top: 8, bottom: 8 }}>
                <CartesianGrid stroke="#1f1f1f" horizontal={false} />
                <XAxis type="number" allowDecimals={false} stroke="#8A8A8A" />
                <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 11 }} stroke="#8A8A8A" />
                <Tooltip formatter={(v) => [`${v} tiket`, "Jumlah"]} contentStyle={{ background: "#141414", border: "1px solid #1F1F1F", color: "#EDEDED" }} />
                <Bar dataKey="count" fill="#2EF08A" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
        <ChartCard title="Tren 6 bulan">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend} margin={{ left: 0, right: 10, top: 8, bottom: 8 }}>
                <CartesianGrid stroke="#1f1f1f" />
                <XAxis dataKey="label" stroke="#8A8A8A" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} stroke="#8A8A8A" />
                <Tooltip formatter={(v) => [`${v} tiket`, "Jumlah"]} contentStyle={{ background: "#141414", border: "1px solid #1F1F1F", color: "#EDEDED" }} />
                <Line type="monotone" dataKey="count" stroke="#2EF08A" strokeWidth={2} dot={{ fill: "#2EF08A" }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* 5. Map */}
      <div className="mt-8 grid gap-4 lg:grid-cols-[1fr_320px] no-print">
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Peta sebaran</h2>
            {filters.point ? <button className="text-xs text-primary underline" onClick={() => setFilters((f) => ({ ...f, point: undefined }))}>Hapus filter lokasi</button> : null}
          </div>
          <TicketMapClient points={points} selectedKey={filters.point ?? null} onSelect={onPointSelect} />
          <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            <span>{missing} tiket tanpa koordinat</span>
            <span className="inline-flex items-center gap-2"><span className="size-2 rounded-full bg-[#2EF08A]" /> Rendah</span>
            <span className="inline-flex items-center gap-2"><span className="size-2 rounded-full bg-[#FBBF24]" /> Sedang</span>
            <span className="inline-flex items-center gap-2"><span className="size-2 rounded-full bg-[#F87171]" /> Tinggi</span>
            <span>Makin besar dan merah, makin banyak tiket</span>
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Lokasi teratas</p>
          <ul className="mt-3 space-y-2">
            {points.slice(0, 5).map((p) => (
              <li key={p.key}>
                <button onClick={() => onPointSelect(p.key)} className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-secondary ${filters.point === p.key ? "bg-secondary" : ""}`}>
                  <span className="truncate pr-3">{p.location}</span>
                  <span className="font-mono text-xs text-muted-foreground">{p.count}</span>
                </button>
              </li>
            ))}
            {points.length === 0 ? <li className="text-sm text-muted-foreground">Belum ada titik lokasi.</li> : null}
          </ul>
        </div>
      </div>

      {/* 6. Table */}
      <div className="mt-8 rounded-2xl border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 no-print">
          <h2 className="font-display text-lg font-semibold">Daftar tiket</h2>
          <div className="flex items-center gap-2">
            <button onClick={exportCsv} className="rounded-full border border-border px-4 py-2 text-sm hover:border-primary/50">Ekspor CSV</button>
            <button onClick={printPage} className="rounded-full border border-border px-4 py-2 text-sm hover:border-primary/50">Cetak</button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="px-4 py-3">Tiket</th>
                <th className="px-4 py-3">Pengadu</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Prioritas</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Respons</th>
                <th className="px-4 py-3">Agen</th>
                <th className="px-4 py-3 no-print">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-10 text-center text-muted-foreground">Tidak ada tiket pada filter ini.</td></tr>
              ) : visible.map((t) => (
                <tr key={t.id} className="border-b border-border/60 hover:bg-secondary/30 cursor-pointer" onClick={() => openTicket(t)}>
                  <td className="px-4 py-3">
                    <div className="font-mono text-xs text-muted-foreground">{t.ticket_code}</div>
                    <div className="mt-1 font-medium text-foreground">{t.subject}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div>{t.requester_name}</div>
                    <div className="text-xs text-muted-foreground">{t.location}</div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{t.service_category}</td>
                  <td className="px-4 py-3"><PriorityBadge priority={t.priority} /></td>
                  <td className="px-4 py-3"><StatusBadge status={t.status} /></td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{slaState(t.sla_due_at, t.status)}</td>
                  <td className="px-4 py-3 text-muted-foreground">{t.assigned_agent_name || "-"}</td>
                  <td className="px-4 py-3 no-print">
                    {t.status !== "Resolved" && t.status !== "Closed" ? (
                      <button
                        onClick={(e) => { e.stopPropagation(); onResolve(t.id); }}
                        className="rounded-full border border-border px-3 py-1.5 text-xs hover:border-primary/50"
                      >
                        Selesaikan
                      </button>
                    ) : <span className="text-xs text-muted-foreground">-</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {visibleCount < filtered.length ? (
          <div className="border-t border-border px-5 py-4 no-print">
            <button onClick={() => setVisibleCount((c) => c + 25)} className="rounded-full border border-border px-4 py-2 text-sm hover:border-primary/50">
              Muat lebih banyak
            </button>
          </div>
        ) : null}
      </div>

      <DetailPanel
        ticket={selected}
        agents={agents}
        comments={comments}
        attachments={attachments}
        loading={loadingDetail}
        onClose={() => setSelected(null)}
        onSaved={(msg) => { setSaveMsg(msg); setSaveErr(null); router.refresh(); }}
        onError={(msg) => { setSaveErr(msg); setSaveMsg(null); }}
      />
      {(saveMsg || saveErr) && selected == null ? (
        <div className={`mt-4 rounded-xl px-4 py-3 text-sm ${saveErr ? "bg-red-500/10 text-red-300" : "bg-primary/10 text-primary"}`}>{saveErr || saveMsg}</div>
      ) : null}
    </div>
  );
}

function CardStat({ label, value, hint, danger }: { label: string; value: number; hint: string; danger?: boolean }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
      <p className={`mt-3 font-display text-3xl font-semibold ${danger ? "text-red-400" : "text-foreground"}`}>{value}</p>
      <p className="mt-2 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}
function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-2 font-display text-2xl font-semibold">{value}</p>
    </div>
  );
}
function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <h3 className="mb-3 font-display text-sm font-semibold">{title}</h3>
      {children}
    </div>
  );
}

function DetailPanel({ ticket, agents, comments, attachments, loading, onClose, onSaved, onError }: {
  ticket: AdminTicketRow | null;
  agents: AgentOption[];
  comments: AdminComment[];
  attachments: { id: string; file_name: string | null; url: string }[];
  loading: boolean;
  onClose: () => void;
  onSaved: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [agentId, setAgentId] = useState("");
  const [note, setNote] = useState("");
  const [isInternal, setIsInternal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // reset when ticket changes
  const ticketId = ticket?.id;
  useEffect(() => {
    setStatus(ticket?.status ?? "");
    setPriority(ticket?.priority ?? "");
    setAgentId(ticket?.assigned_agent_id ?? "");
    setNote("");
    setIsInternal(false);
    setMsg(null);
    setErr(null);
  }, [ticketId, ticket?.status, ticket?.priority, ticket?.assigned_agent_id]);

  if (!ticket) return null;

  async function save() {
    if (!ticket) return;
    const t = ticket;
    setSaving(true); setMsg(null); setErr(null);
    const res = await updateTicketAction({
      ticketId: t.id,
      status,
      priority,
      assignedAgentId: agentId || null,
      note,
      isInternalNote: isInternal,
    });
    setSaving(false);
    if (!res.ok) { setErr(res.error); onError(res.error); return; }
    setMsg("Perubahan tersimpan, notifikasi email dikirim.");
    setNote("");
    onSaved("Perubahan tersimpan, notifikasi email dikirim.");
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
      <div className="h-full w-full max-w-[480px] overflow-y-auto border-l border-border bg-background p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-muted-foreground">{ticket.ticket_code}</p>
            <h2 className="mt-1 font-display text-xl font-semibold">{ticket.subject}</h2>
          </div>
          <button onClick={onClose} className="rounded-full border border-border px-3 py-1.5 text-sm">Tutup</button>
        </div>

        <div className="mt-6 space-y-5 text-sm">
          <section>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Laporan pengadu</p>
            <p className="mt-2 whitespace-pre-wrap text-muted-foreground">{plainText(ticket.description)}</p>
          </section>
          <section>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Data pengadu</p>
            <p className="mt-2 text-foreground">{ticket.requester_name} {ticket.requester_email ? `(${ticket.requester_email})` : ""}</p>
            <p className="text-muted-foreground">{ticket.requester_phone || "-"}</p>
            <p className="text-muted-foreground">{ticket.location}{ticket.kiosk_id ? ` · ${ticket.kiosk_id}` : ""}</p>
          </section>
          <section>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Waktu &amp; target respons</p>
            <p className="mt-2 text-muted-foreground">Dibuat: {fmtDate(ticket.created_at)}</p>
            <p className="text-muted-foreground">SLA: {slaState(ticket.sla_due_at, ticket.status)}</p>
            {ticket.lat != null && ticket.lng != null ? (
              <a className="mt-1 inline-block text-primary underline" href={`https://www.google.com/maps?q=${ticket.lat},${ticket.lng}`} target="_blank" rel="noopener noreferrer">Buka di Google Maps</a>
            ) : null}
          </section>
          <section>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Lampiran</p>
            {loading ? <p className="mt-2 text-muted-foreground">Memuat...</p> : attachments.length === 0 ? <p className="mt-2 text-muted-foreground">Tidak ada lampiran.</p> : (
              <ul className="mt-2 space-y-1">
                {attachments.map((a) => <li key={a.id}><a className="text-primary underline" href={a.url} target="_blank" rel="noreferrer">{a.file_name || "Lampiran"}</a></li>)}
              </ul>
            )}
          </section>

          <section className="border-t border-border pt-5">
            <p className="font-display text-base font-semibold">Tindakan</p>
            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs text-muted-foreground">Status tiket</label>
                <select value={status} onChange={(e) => setStatus(e.target.value)} className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm">
                  {TICKET_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.value}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted-foreground">Prioritas</label>
                <select value={priority} onChange={(e) => setPriority(e.target.value)} className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm">
                  {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.value}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted-foreground">Agen penanggung jawab</label>
                <select value={agentId} onChange={(e) => setAgentId(e.target.value)} className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm">
                  <option value="">Lepas penugasan</option>
                  {agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted-foreground">Catatan untuk pengadu</label>
                <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1200} rows={4} placeholder="Contoh: Masalah sudah selesai. Perangkat hanya perlu di-restart dan saat ini sudah normal kembali." className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm" />
                <p className="mt-1 text-xs text-muted-foreground">Catatan ini muncul di email pengadu dan tersimpan di riwayat tiket.</p>
              </div>
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <input type="checkbox" checked={isInternal} onChange={(e) => setIsInternal(e.target.checked)} />
                Jadikan catatan internal
              </label>
              <p className="text-xs text-muted-foreground">Balas pengadu lewat kolom di bawah, atau centang “catatan internal” bila hanya untuk tim.</p>
              {err ? <p className="text-sm text-red-400">{err}</p> : null}
              {msg ? <p className="text-sm text-primary">{msg}</p> : null}
              <button onClick={save} disabled={saving} className="inline-flex rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60">
                {saving ? "Menyimpan…" : "Simpan & kirim email"}
              </button>
            </div>
          </section>

          <section className="border-t border-border pt-5">
            <p className="font-display text-base font-semibold">Riwayat tanggapan</p>
            {loading ? <p className="mt-2 text-muted-foreground">Memuat...</p> : comments.length === 0 ? <p className="mt-2 text-muted-foreground">Belum ada tanggapan.</p> : (
              <ul className="mt-3 space-y-3">
                {comments.map((c) => (
                  <li key={c.id} className="rounded-xl border border-border bg-card p-3">
                    <div className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">{c.user_name || "Sistem"}</span>
                      <span>{c.is_internal_note ? "Catatan internal" : c.user_role}</span>
                      <span>{fmtDate(c.created_at)}</span>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{plainText(c.message)}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}



