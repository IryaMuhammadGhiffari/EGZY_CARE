import { query } from "@/server/db";
import type { KnowledgeArticle } from "@/lib/knowledge";

type ArticleRow = {
  id: string;
  title: string;
  summary: string | null;
  body: string;
  category: string | null;
  tags: string[] | null;
};

const SELECT_ARTICLES = `
  select id, title, summary, body, category, tags
  from kb_articles
  where is_published = true
  order by title asc
  limit $1
`;

function toArticle(row: ArticleRow): KnowledgeArticle {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    body: row.body,
    category: row.category,
    tags: row.tags ?? [],
  };
}

/** Artikel Beranda: maksimal 12 artikel terbit, urut judul. */
export async function listHomeArticles(): Promise<KnowledgeArticle[]> {
  const rows = await query<ArticleRow>(SELECT_ARTICLES, [12]);
  return rows.map(toArticle);
}

/** Basis pengetahuan: maksimal 100 artikel terbit, urut judul. */
export async function listKnowledgeArticles(): Promise<KnowledgeArticle[]> {
  const rows = await query<ArticleRow>(SELECT_ARTICLES, [100]);
  return rows.map(toArticle);
}
