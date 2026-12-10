"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";

import { articleMatches, type KnowledgeArticle } from "@/lib/knowledge";

const POPULAR = [
  "Printer macet",
  "QRIS gagal",
  "Kiosk offline",
  "Layar tidak responsif",
];

export function HomeHeroSearch({ articles }: { articles: KnowledgeArticle[] }) {
  const [query, setQuery] = useState("");

  const results = useMemo(
    () => (query.trim() ? articles.filter((a) => articleMatches(a, query)) : []),
    [articles, query],
  );

  const knowledgeHref = query.trim()
    ? `/knowledge?q=${encodeURIComponent(query.trim())}`
    : "/knowledge";

  return (
    <div className="mx-auto mt-8 max-w-2xl text-left">
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cari kendala, contoh: printer macet, QRIS gagal..."
          aria-label="Cari panduan kendala"
          className="h-14 w-full rounded-xl border border-input bg-card pl-12 pr-4 text-[15px] text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/30"
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm text-muted-foreground">
        <span>Populer:</span>
        {POPULAR.map((term) => (
          <button
            key={term}
            type="button"
            onClick={() => setQuery(term)}
            className="rounded-full border border-border px-3 py-1 text-xs transition-colors hover:border-primary/60 hover:text-foreground"
          >
            {term}
          </button>
        ))}
      </div>

      {query.trim() ? (
        <div className="mt-4 rounded-xl border border-border bg-popover p-2">
          {results.length ? (
            <ul className="space-y-1">
              {results.slice(0, 5).map((article) => (
                <li key={article.id}>
                  <Link
                    href={`/knowledge?q=${encodeURIComponent(query.trim())}&article=${article.id}`}
                    className="block rounded-lg px-3 py-2 hover:bg-secondary"
                  >
                    <span className="block text-sm text-foreground">
                      {article.title}
                    </span>
                    {article.category ? (
                      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                        {article.category}
                      </span>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-3 py-2 text-sm text-muted-foreground">
              Tidak ada panduan yang cocok.
            </p>
          )}
          <Link
            href={knowledgeHref}
            className="mt-1 block rounded-lg px-3 py-2 text-sm text-primary hover:bg-secondary"
          >
            Lihat semua hasil di basis pengetahuan
          </Link>
        </div>
      ) : null}
    </div>
  );
}



