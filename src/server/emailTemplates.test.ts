import { describe, expect, it } from "vitest";
import { buildTicketReceivedMail, buildTicketUpdateMail } from "@/server/emailTemplates";

describe("emailTemplates", () => {
  it("membuat email tiket diterima (A) sesuai data", () => {
    const mail = buildTicketReceivedMail({
      to: "user@example.com",
      ticket_code: "EGZ-2026-0001",
      requester_name: "Budi",
      location: "Mall A",
      service_category: "Kiosk Hardware",
      sub_category: "Printer Macet / Kertas Habis",
      priority: "High",
      sla_due_at: "2026-05-10T01:00:00Z",
      subject: "Printer Macet / Kertas Habis - Mall A",
    });
    expect(mail.subject).toBe("[EGZ-2026-0001] Tiket dukungan EGZY diterima");
    expect(mail.html).toContain("EGZY SUPPORT CENTER");
    expect(mail.html).toContain("Tiket dukungan Anda telah kami terima");
    expect(mail.html).toContain("Halo Budi");
    expect(mail.html).toContain("Kiosk Hardware — Printer Macet / Kertas Habis");
    expect(mail.html).toContain("Mohon jangan membalas email ini.");
    expect(mail.html).not.toContain("Catatan tim support");
  });

  it("membuat email pembaruan (B) dan menyertakan catatan bila ada", () => {
    const mail = buildTicketUpdateMail({
      to: "user@example.com",
      ticket_code: "EGZ-2026-0001",
      requester_name: "Budi",
      subject: "Printer Macet / Kertas Habis - Mall A",
      status: "Resolved",
      priority: "High",
      assigned_agent_name: "Agen 1",
      note: "Sudah diperbaiki.",
    });
    expect(mail.subject).toBe("[EGZ-2026-0001] Resolved — EGZY Support");
    expect(mail.html).toContain("Pembaruan tiket EGZ-2026-0001: Resolved");
    expect(mail.html).toContain("Catatan tim support");
    expect(mail.html).toContain("Sudah diperbaiki.");
    expect(mail.html).toContain("Agen 1");
  });

  it("email pembaruan tanpa catatan tidak merender kotak catatan dan agen kosong jadi Belum ditugaskan", () => {
    const mail = buildTicketUpdateMail({
      to: "user@example.com",
      ticket_code: "EGZ-2026-0002",
      requester_name: "Sari",
      subject: "Tes",
      status: "In Progress",
      priority: "Low",
      assigned_agent_name: null,
      note: "",
    });
    expect(mail.html).not.toContain("Catatan tim support");
    expect(mail.html).toContain("Belum ditugaskan");
  });
});
