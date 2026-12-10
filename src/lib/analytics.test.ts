import { describe, expect, it } from "vitest";
import { formatDurationMs, perJenis, pointColor, pointKey, pointRadius, ringkasan, titikLokasi, topKendala, trenBulanan } from "@/lib/analytics";

const base = {
  id: "1",
  status: "Open",
  priority: "Medium",
  service_category: "Kiosk Hardware",
  sub_category: "Printer Macet / Kertas Habis",
  location: "Lokasi A",
  created_at: "2026-05-10T00:00:00Z",
};

describe("analytics", () => {
  it("ringkasan menghitung status dan SLA terlampaui", () => {
    const now = new Date("2026-05-10T10:00:00Z");
    const r = ringkasan([
      { ...base, status: "Open", sla_due_at: "2026-05-10T09:00:00Z" },
      { ...base, id: "2", status: "In Progress", sla_due_at: "2026-05-10T11:00:00Z" },
      { ...base, id: "3", status: "Pending Vendor", sla_due_at: null },
      { ...base, id: "4", status: "Resolved", resolved_at: "2026-05-10T02:00:00Z" },
      { ...base, id: "5", status: "Closed", resolved_at: null },
    ], now);
    expect(r.open).toBe(1);
    expect(r.inProgress).toBe(1);
    expect(r.pendingVendor).toBe(1);
    expect(r.resolved).toBe(1);
    expect(r.overdue).toBe(1);
    expect(r.total).toBe(5);
    expect(r.belumSelesai).toBe(3);
    expect(r.selesai).toBe(2);
  });

  it("tiket belum selesai tidak masuk rata-rata waktu selesai", () => {
    const r = ringkasan([
      { ...base, status: "Open", resolved_at: null },
      { ...base, id: "2", status: "Resolved", created_at: "2026-05-10T00:00:00Z", resolved_at: "2026-05-10T01:00:00Z" },
      { ...base, id: "3", status: "Closed", created_at: "2026-05-10T00:00:00Z", resolved_at: "2026-05-10T03:00:00Z" },
    ], new Date("2026-05-10T10:00:00Z"));
    expect(r.avgResolutionMs).toBe(2 * 60 * 60 * 1000);
    expect(formatDurationMs(r.avgResolutionMs)).toContain("jam");
  });

  it("bulan kosong menghasilkan nilai nol/aman", () => {
    const r = ringkasan([]);
    expect(r.total).toBe(0);
    expect(r.avgResolutionMs).toBeNull();
    expect(perJenis([])).toEqual([]);
    expect(topKendala([])).toEqual([]);
    expect(titikLokasi([])).toEqual({ points: [], missing: 0 });
  });

  it("perJenis dan topKendala mengelompokkan", () => {
    const tickets = [
      { ...base, service_category: "Kiosk Hardware", sub_category: "Printer Macet / Kertas Habis" },
      { ...base, id: "2", service_category: "Kiosk Hardware", sub_category: "Printer Macet / Kertas Habis" },
      { ...base, id: "3", service_category: "Jaringan & Konektivitas", sub_category: "Kiosk Offline / Tanpa Internet" },
    ];
    expect(perJenis(tickets)[0]).toEqual({ name: "Kiosk Hardware", count: 2 });
    expect(topKendala(tickets, 5)[0].name).toBe("Printer Macet / Kertas Habis");
  });

  it("trenBulanan mengisi 6 bulan dengan nol", () => {
    const now = new Date("2026-06-15T00:00:00Z");
    const t = trenBulanan([{ ...base, created_at: "2026-05-01T00:00:00Z" }], now, 6);
    expect(t).toHaveLength(6);
    expect(t[4].key).toBe("2026-05");
    expect(t[4].count).toBe(1);
    expect(t[0].count).toBe(0);
  });

  it("titikLokasi mengelompokkan titik berdekatan (3 desimal)", () => {
    const { points, missing } = titikLokasi([
      { ...base, location: "Mall A", lat: -6.20001, lng: 106.81661, service_category: "Kiosk Hardware" },
      { ...base, id: "2", location: "Mall A", lat: -6.20004, lng: 106.81664, service_category: "Jaringan & Konektivitas" },
      { ...base, id: "3", location: "Mall B", lat: -6.3, lng: 106.9, service_category: "Kiosk Hardware" },
      { ...base, id: "4", location: "Tanpa koordinat", lat: null, lng: null },
    ]);
    expect(missing).toBe(1);
    expect(points).toHaveLength(2);
    expect(points[0].count).toBe(2);
    expect(points[0].key).toBe(pointKey(-6.20001, 106.81661));
  });

  it("warna/radius titik mengikuti aturan", () => {
    const counts = [1, 2, 3, 10];
    expect(pointColor(1, counts)).toBe("#2EF08A");
    expect(pointColor(3, counts)).toBe("#FBBF24");
    expect(pointColor(10, counts)).toBe("#F87171");
    expect(pointRadius(1)).toBeGreaterThan(8);
  });
});
