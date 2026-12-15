"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";

import { plainText } from "@/lib/format";
import {
  ALL_CATEGORIES,
  filterArticles,
  listCategories,
  type KnowledgeArticle,
} from "@/lib/knowledge";

export function KnowledgeBrowser({
  articles,
  initialQuery = "",
  initialCategory = ALL_CATEGORIES,
  initialArticleId,
}: {
  articles: KnowledgeArticle[];
  initialQuery?: string;
  initialCategory?: string;
  initialArticleId?: string;
}) {
  const categories = useMemo(() => listCategories(articles), [articles]);
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(
    categories.includes(initialCategory) ? initialCategory : ALL_CATEGORIES,
  );
  const [selectedId, setSelectedId] = useState<string | undefined>(
    initialArticleId ?? articles[0]?.id,
  );

  const filtered = useMemo(
    () => filterArticles(articles, query, category),
    [articles, query, category],
  );

  const selected = useMemo(
    () => articles.find((article) => article.id === selectedId),
    [articles, selectedId],
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
      <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Cari panduan, contoh: printer, QRIS, offline…"
            aria-label="Cari panduan"
            className="h-11 w-full rounded-xl border border-input bg-background pl-10 pr-3 text-sm outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/30"
          />
        </div>

        <label htmlFor="kategori" className="sr-only">
          Filter kategori
        </label>
        <select
          id="kategori"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          className="mt-3 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground outline-none focus:border-primary"
        >
          <option value={ALL_CATEGORIES}>{ALL_CATEGORIES}</option>
          {categories.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>

        <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.18em] text-[#8A8A8A]">
          {filtered.length} panduan
        </p>

        <div className="mt-3 max-h-[28rem] overflow-y-auto lg:max-h-[calc(100vh-18rem)]">
          {filtered.length ? (
            <ul className="space-y-1.5">
              {filtered.map((article) => {
                const active = article.id === selectedId;
                return (
                  <li key={article.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(article.id)}
                      aria-current={active ? "true" : undefined}
                      className={`w-full rounded-xl border px-3.5 py-3 text-left transition-colors ${
                        active
                          ? "border-primary/50 bg-accent"
                          : "border-transparent hover:border-border hover:bg-secondary"
                      }`}
                    >
                      {article.category ? (
                        <span className="block font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground">
                          {article.category}
                        </span>
                      ) : null}
                      <span className="mt-1 block text-sm font-medium leading-snug">
                        {article.title}
                      </span>
                      {article.summary ? (
                        <span className="mt-1 block line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                          {article.summary}
                        </span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-xl border border-dashed border-border px-4 py-6 text-sm leading-relaxed text-muted-foreground">
              Tidak ada panduan yang cocok. Coba kata kunci lain atau ajukan
              tiket dukungan.
            </p>
          )}
        </div>
      </div>

      <article className="min-h-[24rem] rounded-2xl border border-border bg-card p-5 sm:p-7">
        {selected ? (
          <>
            {selected.category ? (
              <p className="eyebrow">{selected.category}</p>
            ) : null}
            <h2 className="mt-3 font-display text-2xl font-semibold leading-tight">
              {selected.title}
            </h2>
            {selected.summary ? (
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                {selected.summary}
              </p>
            ) : null}
            <div className="mt-6 space-y-4 border-t border-border pt-6 text-[15px] leading-relaxed text-foreground/90">
              {plainText(selected.body)
                .split("\n")
                .filter(Boolean)
                .map((paragraph, index) => (
                  <p key={index}>{paragraph}</p>
                ))}
            </div>
            {selected.tags.length ? (
              <ul className="mt-6 flex flex-wrap gap-2">
                {selected.tags.map((tag) => (
                  <li
                    key={tag}
                    className="rounded-full border border-border px-2.5 py-1 font-mono text-[10px] tracking-[0.08em] text-muted-foreground"
                  >
                    {tag}
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        ) : (
          <p className="flex min-h-[20rem] items-center justify-center text-sm text-muted-foreground">
            Pilih panduan untuk membaca detailnya.
          </p>
        )}
      </article>
    </div>
  );
}
