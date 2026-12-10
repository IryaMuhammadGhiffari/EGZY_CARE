export type KnowledgeArticle = {
  id: string;
  title: string;
  summary: string | null;
  body: string;
  category: string | null;
  tags: string[];
};

export const ALL_CATEGORIES = "Semua kategori";

const collator = new Intl.Collator("id", { sensitivity: "base" });

export function sortArticles<T extends { title: string }>(articles: T[]): T[] {
  return [...articles].sort((a, b) => collator.compare(a.title, b.title));
}

export function articleMatches(article: KnowledgeArticle, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const haystack = [
    article.title,
    article.summary ?? "",
    article.body,
    article.category ?? "",
    ...article.tags,
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(needle);
}

export function filterArticles(
  articles: KnowledgeArticle[],
  query: string,
  category: string = ALL_CATEGORIES,
): KnowledgeArticle[] {
  return articles.filter(
    (article) =>
      (category === ALL_CATEGORIES || article.category === category) &&
      articleMatches(article, query),
  );
}

export function listCategories(articles: KnowledgeArticle[]): string[] {
  const categories = new Set<string>();
  for (const article of articles) {
    if (article.category) categories.add(article.category);
  }
  return [...categories].sort((a, b) => collator.compare(a, b));
}
