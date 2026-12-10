import { describe, expect, it } from "vitest";

import {
  ALL_CATEGORIES,
  filterArticles,
  listCategories,
  sortArticles,
  type KnowledgeArticle,
} from "@/lib/knowledge";

const articles: KnowledgeArticle[] = [
  {
    id: "1",
    title: "QRIS gagal atau transaksi timeout",
    summary: "Penyebab umum kegagalan QRIS",
    body: "Pastikan koneksi internet stabil.",
    category: "Integrasi & Payment Gateway",
    tags: ["qris", "timeout"],
  },
  {
    id: "2",
    title: "Aplikasi SIPD error",
    summary: "Memuat ulang aplikasi",
    body: "Tutup paksa aplikasi lalu buka kembali.",
    category: "Kiosk Software / Aplikasi",
    tags: ["sipd"],
  },
  {
    id: "3",
    title: "Printer thermal macet",
    summary: "Memulihkan printer",
    body: "Periksa gulungan kertas.",
    category: "Kiosk Hardware",
    tags: ["printer"],
  },
];

describe("filterArticles", () => {
  it("mencari pada judul, isi, dan tag tanpa membedakan huruf", () => {
    expect(filterArticles(articles, "PRINTER").map((a) => a.id)).toEqual(["3"]);
    expect(filterArticles(articles, "internet").map((a) => a.id)).toEqual(["1"]);
    expect(filterArticles(articles, "sipd").map((a) => a.id)).toEqual(["2"]);
  });

  it("memfilter kategori", () => {
    expect(
      filterArticles(articles, "", "Kiosk Hardware").map((a) => a.id),
    ).toEqual(["3"]);
    expect(filterArticles(articles, "", ALL_CATEGORIES)).toHaveLength(3);
  });

  it("menggabungkan pencarian dan kategori", () => {
    expect(filterArticles(articles, "qris", "Kiosk Hardware")).toEqual([]);
    expect(
      filterArticles(articles, "qris", "Integrasi & Payment Gateway"),
    ).toHaveLength(1);
  });
});

describe("sortArticles", () => {
  it("mengurutkan judul secara alfabetis", () => {
    expect(sortArticles(articles).map((a) => a.title)).toEqual([
      "Aplikasi SIPD error",
      "Printer thermal macet",
      "QRIS gagal atau transaksi timeout",
    ]);
  });
});

describe("listCategories", () => {
  it("mengembalikan kategori unik terurut", () => {
    expect(listCategories(articles)).toEqual([
      "Integrasi & Payment Gateway",
      "Kiosk Hardware",
      "Kiosk Software / Aplikasi",
    ]);
  });
});
