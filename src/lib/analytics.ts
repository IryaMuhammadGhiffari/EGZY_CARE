export type TicketForAnalytics = {
  id: string;
  status: string;
  priority: string;
  service_category: string;
  sub_category: string;
  location: string;
  created_at: string | Date;
  resolved_at?: string | Date | null;
  closed_at?: string | Date | null;
  sla_due_at?: string | Date | null;
  lat?: number | null;
  lng?: number | null;
};

export type DashboardFilters = {
  month?: string; // YYYY-MM
  status?: string;
  priority?: string;
  service?: string;
  location?: string;
  q?: string;
  point?: string; // "lat,lng" rounded key
};

const OPEN_STATUSES = new Set(["Open", "In Progress", "Pending Vendor"]);

function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function monthKey(value: string | Date): string {
  const d = toDate(value);
  if (!d) return "";
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function inMonth(ticket: TicketForAnalytics, month?: string): boolean {
  if (!month) return true;
  return monthKey(ticket.created_at) === month;
}

export function matchesFilters(ticket: TicketForAnalytics, filters: DashboardFilters): boolean {
  if (filters.month && !inMonth(ticket, filters.month)) return false;
  if (filters.status && filters.status !== "Semua status" && ticket.status !== filters.status) return false;
  if (filters.priority && filters.priority !== "Semua prioritas" && ticket.priority !== filters.priority) return false;
  if (filters.service && filters.service !== "Semua layanan" && ticket.service_category !== filters.service) return false;
  if (filters.location && filters.location !== "Semua lokasi" && ticket.location !== filters.location) return false;
  if (filters.q) {
    const needle = filters.q.trim().toLowerCase();
    if (needle) {
      const hay = [ticket.id, (ticket as any).ticket_code, (ticket as any).subject, (ticket as any).requester_name, ticket.location, ticket.service_category, ticket.sub_category]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(needle)) return false;
    }
  }
  if (filters.point) {
    const key = pointKey(ticket.lat, ticket.lng);
    if (key !== filters.point) return false;
  }
  return true;
}

export function filterTickets<T extends TicketForAnalytics>(tickets: T[], filters: DashboardFilters): T[] {
  return tickets.filter((t) => matchesFilters(t, filters));
}

export function ringkasan(tickets: TicketForAnalytics[], now: Date = new Date()) {
  let open = 0, inProgress = 0, pendingVendor = 0, resolved = 0, overdue = 0;
  for (const t of tickets) {
    if (t.status === "Open") open++;
    else if (t.status === "In Progress") inProgress++;
    else if (t.status === "Pending Vendor") pendingVendor++;
    else if (t.status === "Resolved") resolved++;
    if (OPEN_STATUSES.has(t.status)) {
      const due = toDate(t.sla_due_at);
      if (due && due.getTime() < now.getTime()) overdue++;
    }
  }
  const total = tickets.length;
  const belumSelesai = tickets.filter((t) => OPEN_STATUSES.has(t.status)).length;
  const selesai = tickets.filter((t) => t.status === "Resolved" || t.status === "Closed").length;
  const doneDurations: number[] = [];
  for (const t of tickets) {
    const resolvedAt = toDate(t.resolved_at);
    const createdAt = toDate(t.created_at);
    if (resolvedAt && createdAt) doneDurations.push(Math.max(0, resolvedAt.getTime() - createdAt.getTime()));
  }
  const avgMs = doneDurations.length ? Math.round(doneDurations.reduce((a, b) => a + b, 0) / doneDurations.length) : null;
  return { open, inProgress, pendingVendor, resolved, overdue, total, belumSelesai, selesai, avgResolutionMs: avgMs };
}

export function perJenis(tickets: TicketForAnalytics[]) {
  const map = new Map<string, number>();
  for (const t of tickets) {
    const k = t.service_category || "Lainnya";
    map.set(k, (map.get(k) ?? 0) + 1);
  }
  return [...map.entries()].map(([name, count]) => ({ name, count })).sort((a,b)=>b.count-a.count || a.name.localeCompare(b.name));
}

export function topKendala(tickets: TicketForAnalytics[], limit = 5) {
  const map = new Map<string, number>();
  for (const t of tickets) {
    const k = t.sub_category || "Lainnya";
    map.set(k, (map.get(k) ?? 0) + 1);
  }
  return [...map.entries()].map(([name, count]) => ({ name, count })).sort((a,b)=>b.count-a.count || a.name.localeCompare(b.name)).slice(0, limit);
}

export function trenBulanan(tickets: TicketForAnalytics[], now: Date = new Date(), months = 6) {
  // last `months` months ending at now month, inclusive
  const keys: string[] = [];
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  for (let i = months - 1; i >= 0; i--) {
    const dt = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1));
    keys.push(`${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`);
  }
  const counts = new Map<string, number>(keys.map((k) => [k, 0]));
  for (const t of tickets) {
    const k = monthKey(t.created_at);
    if (counts.has(k)) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const monthNames = ["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];
  return keys.map((k) => {
    const [y, m] = k.split("-").map(Number);
    return { key: k, label: `${monthNames[(m || 1) - 1]} ${String(y).slice(-2)}`, count: counts.get(k) ?? 0 };
  });
}

export function pointKey(lat?: number | null, lng?: number | null): string | null {
  if (lat == null || lng == null || Number.isNaN(lat) || Number.isNaN(lng)) return null;
  return `${lat.toFixed(3)},${lng.toFixed(3)}`;
}

export type LocationPoint = {
  key: string;
  lat: number;
  lng: number;
  location: string;
  count: number;
  topService: string;
};

export function titikLokasi(tickets: TicketForAnalytics[]): { points: LocationPoint[]; missing: number } {
  const groups = new Map<string, { lat: number; lng: number; location: string; count: number; services: Map<string, number> }>();
  let missing = 0;
  for (const t of tickets) {
    const key = pointKey(t.lat, t.lng);
    if (!key) { missing++; continue; }
    const [latS, lngS] = key.split(",");
    const lat = Number(latS);
    const lng = Number(lngS);
    const g = groups.get(key) ?? { lat, lng, location: t.location || "Lokasi tidak diketahui", count: 0, services: new Map<string, number>() };
    g.count += 1;
    // keep first non-empty location label
    if (!g.location && t.location) g.location = t.location;
    const svc = t.service_category || "Lainnya";
    g.services.set(svc, (g.services.get(svc) ?? 0) + 1);
    groups.set(key, g);
  }
  const points = [...groups.entries()].map(([key, g]) => {
    let topService = "";
    let topN = -1;
    for (const [name, n] of g.services.entries()) {
      if (n > topN || (n === topN && name.localeCompare(topService) < 0)) { topService = name; topN = n; }
    }
    return { key, lat: g.lat, lng: g.lng, location: g.location, count: g.count, topService };
  }).sort((a,b)=>b.count-a.count || a.location.localeCompare(b.location));
  return { points, missing };
}

export function pointColor(count: number, sortedCounts: number[]): string {
  if (sortedCounts.length === 0) return "#2EF08A";
  const max = sortedCounts[sortedCounts.length - 1];
  const p75Index = Math.floor(0.75 * (sortedCounts.length - 1));
  const p75 = sortedCounts[p75Index];
  if (count >= max && max > p75) return "#F87171";
  if (count >= p75 && p75 > sortedCounts[0]) return "#FBBF24";
  return "#2EF08A";
}

export function pointRadius(count: number): number {
  return 8 + Math.sqrt(Math.max(1, count)) * 6;
}

export function formatDurationMs(ms: number | null): string {
  if (ms == null) return "-";
  const totalMinutes = Math.round(ms / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days} hr ${hours} jam`;
  if (hours > 0) return `${hours} jam ${minutes} mnt`;
  return `${minutes} mnt`;
}
