import { KnowledgeBrowser } from "@/components/KnowledgeBrowser";
import { listKnowledgeArticles } from "@/server/articles";

export const dynamic = "force-dynamic";

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function KnowledgePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const articles = await listKnowledgeArticles();

  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <header className="mx-auto max-w-2xl text-center">
        <p className="eyebrow">Basis Pengetahuan</p>
        <h1 className="mt-3 font-display text-2xl font-semibold sm:text-3xl">
          Panduan pemecahan masalah kiosk
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Telusuri panduan singkat yang disusun tim teknis EGZY sebelum
          mengajukan tiket dukungan.
        </p>
      </header>

      <div className="mt-8">
        <KnowledgeBrowser
          articles={articles}
          initialQuery={first(params.q) ?? ""}
          initialCategory={first(params.category) ?? ""}
          initialArticleId={first(params.article)}
        />
      </div>
    </div>
  );
}

