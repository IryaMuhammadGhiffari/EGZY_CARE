import { describe, expect, it } from "vitest";

import {
  OPEN_STATUSES,
  PRIORITIES,
  SERVICE_CATEGORIES,
  SUB_CATEGORIES,
  TICKET_STATUSES,
} from "@/lib/ticketConfig";

describe("ticketConfig", () => {
  it("memuat 5 jenis layanan dengan urutan sesuai dokumen", () => {
    expect(SERVICE_CATEGORIES.map((service) => service.label)).toEqual([
      "Kiosk Hardware",
      "Kiosk Software / Aplikasi",
      "Integrasi & Payment Gateway",
      "Jaringan & Konektivitas",
      "Permintaan Layanan / Bimtek",
    ]);
  });

  it("memuat jumlah kendala 7, 6, 6, 6, 6", () => {
    expect(
      SERVICE_CATEGORIES.map(
        (service) => SUB_CATEGORIES[service.label].length,
      ),
    ).toEqual([7, 6, 6, 6, 6]);
  });

  it("memuat prioritas dan SLA sesuai dokumen", () => {
    expect(
      PRIORITIES.map((priority) => [
        priority.value,
        priority.slaMinutes,
        priority.slaLabel,
      ]),
    ).toEqual([
      ["Low", 1440, "24 jam"],
      ["Medium", 60, "30–60 menit"],
      ["High", 30, "15–30 menit"],
      ["Critical", 10, "5–10 menit"],
    ]);
  });

  it("memuat urutan status dan status terbuka", () => {
    expect(TICKET_STATUSES.map((status) => status.value)).toEqual([
      "Open",
      "In Progress",
      "Pending Vendor",
      "Resolved",
      "Closed",
    ]);
    expect(OPEN_STATUSES).toEqual(["Open", "In Progress", "Pending Vendor"]);
  });
});
