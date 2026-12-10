import { describe, expect, it } from "vitest";

import {
  createTicketSchema,
  findForbiddenTicketFields,
  validateAttachment,
  validateStep1,
  validateStep2,
  validateStep3,
} from "@/lib/submitValidation";
import { buildObjectKey, isAllowedAttachment } from "@/server/storage";

describe("validateStep1", () => {
  it("menolak langkah 1 kosong", () => {
    expect(validateStep1({})).toEqual({
      service_category: "Pilih jenis layanan.",
      sub_category: "Pilih kendala spesifik.",
    });
  });

  it("menolak kendala yang tidak cocok dengan layanan", () => {
    expect(
      validateStep1({
        service_category: "Kiosk Hardware",
        sub_category: "Kiosk Offline / Tanpa Internet",
      }),
    ).toEqual({ sub_category: "Pilih kendala spesifik." });
  });

  it("menerima langkah 1 yang valid", () => {
    expect(
      validateStep1({
        service_category: "Kiosk Hardware",
        sub_category: "Printer Macet / Kertas Habis",
      }),
    ).toEqual({});
  });
});

describe("validateStep2", () => {
  it("menolak deskripsi pendek dan lokasi kosong", () => {
    expect(validateStep2({ description: "pendek", location: "   " })).toEqual({
      description: "Tuliskan kendala minimal 10 karakter.",
      location: "Lokasi kiosk wajib diisi.",
    });
  });

  it("menerima langkah 2 yang valid", () => {
    expect(
      validateStep2({
        description: "Printer tidak mengeluarkan struk.",
        location: "Bapenda Sumatera Barat",
      }),
    ).toEqual({});
  });
});

describe("validateStep3", () => {
  it("memvalidasi kontak dan persetujuan", () => {
    expect(
      validateStep3({
        requester_name: "",
        requester_phone: "",
        requester_email: "salah",
        consent: false,
      }),
    ).toEqual({
      requester_name: "Nama wajib diisi.",
      requester_phone: "Nomor WhatsApp wajib diisi.",
      requester_email: "Masukkan email yang valid.",
      consent: "Centang persetujuan di atas sebelum mengirim tiket.",
    });
  });

  it("menerima langkah 3 yang valid", () => {
    expect(
      validateStep3({
        requester_name: "Nama",
        requester_phone: "0812",
        requester_email: "nama@instansi.go.id",
        consent: true,
      }),
    ).toEqual({});
  });
});

describe("lampiran", () => {
  it("menolak file terlalu besar", () => {
    expect(
      validateAttachment({
        fileName: "foto.jpg",
        fileType: "image/jpeg",
        fileSize: 10 * 1024 * 1024 + 1,
      }),
    ).toBe('"foto.jpg" melebihi 10MB.');
  });

  it("menolak tipe yang tidak didukung", () => {
    expect(
      validateAttachment({
        fileName: "skrip.exe",
        fileType: "application/x-msdownload",
        fileSize: 100,
      }),
    ).toBe('Format "skrip.exe" tidak didukung. Gunakan JPG, PNG, PDF, atau file LOG.');
  });

  it("mengizinkan log/txt walau mime tidak umum", () => {
    expect(isAllowedAttachment("error.log", "application/octet-stream")).toBe(true);
    expect(
      validateAttachment({
        fileName: "error.log",
        fileType: "application/octet-stream",
        fileSize: 100,
      }),
    ).toBeNull();
  });
});

describe("kunci objek", () => {
  it("membuat kunci aman dengan pola user/ticket/timestamp-nama", () => {
    expect(buildObjectKey("user 1", "ticket 2", "Foto Layar.JPG", 1700000000000)).toBe(
      "user-1/ticket-2/1700000000000-Foto-Layar.JPG",
    );
  });
});

describe("createTicket menolak field terlarang", () => {
  it("mendeteksi field server-side yang tidak boleh dikirim klien", () => {
    expect(
      findForbiddenTicketFields({
        service_category: "Kiosk Hardware",
        status: "Closed",
        ticket_code: "EGZ-2026-0001",
        assigned_agent_name: "Admin",
      }),
    ).toEqual(["ticket_code", "status", "assigned_agent_name"]);
  });

  it("skema createTicket menolak field terlarang", () => {
    const result = createTicketSchema.safeParse({
      service_category: "Kiosk Hardware",
      sub_category: "Printer Macet / Kertas Habis",
      priority: "Medium",
      description: "Printer macet sejak pagi.",
      location: "Bapenda Sleman",
      requester_name: "Nama",
      requester_phone: "0812",
      requester_email: "nama@contoh.id",
      consent: true,
      status: "Closed",
    });
    expect(result.success).toBe(false);
  });
});
