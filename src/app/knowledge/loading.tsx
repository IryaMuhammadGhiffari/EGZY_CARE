export default function KnowledgeLoading() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <div className="h-4 w-32 animate-pulse rounded bg-secondary" />
      <div className="mt-4 h-8 w-80 max-w-full animate-pulse rounded bg-secondary" />
      <p className="mt-10 text-sm text-muted-foreground">Memuat panduan…</p>
    </div>
  );
}
