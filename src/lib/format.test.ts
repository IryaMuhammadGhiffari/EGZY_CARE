import { describe, expect, it } from "vitest";

import { formatRelative, plainText, slaState } from "@/lib/format";

const NOW = new Date("2026-12-09T10:00:00+07:00");

describe("slaState", () => {
  it("mengembalikan Tanpa SLA bila tenggat kosong", () => {
    expect(slaState(null, "Open", NOW)).toBe("Tanpa SLA");
  });

  it("mengembalikan SLA selesai untuk status selesai", () => {
    expect(slaState(new Date("2026-12-09T09:00:00+07:00"), "Resolved", NOW)).toBe(
      "SLA selesai",
    );
    expect(slaState(null, "Closed", NOW)).toBe("SLA selesai");
  });

  it("menghitung tersisa dan lewat", () => {
    expect(slaState("2026-12-09T12:00:00+07:00", "Open", NOW)).toBe(
      "Tersisa 2 jam",
    );
    expect(slaState("2026-12-09T07:00:00+07:00", "Open", NOW)).toBe(
      "Lewat 3 jam",
    );
  });
});

describe("formatRelative", () => {
  it("memakai bahasa Indonesia", () => {
    const text = formatRelative("2026-12-06T10:00:00+07:00", NOW);
    expect(text).toContain("3 hari");
    expect(text).toContain("lalu");
  });

  it("mengembalikan string kosong untuk nilai tidak valid", () => {
    expect(formatRelative(null, NOW)).toBe("");
    expect(formatRelative("bukan tanggal", NOW)).toBe("");
  });
});

describe("plainText", () => {
  it("membuang markup dan mengubah entitas", () => {
    expect(
      plainText("<p>Halo <strong>dunia</strong></p><br>Baris &amp; dua"),
    ).toBe("Halo dunia\nBaris & dua");
  });
});
