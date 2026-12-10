export function AuthShell({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col px-5 py-14 text-center sm:py-20">
      <p className="eyebrow">EGZY Support Center</p>
      <h1 className="mt-3 font-display text-2xl font-semibold sm:text-3xl">
        {title}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {description}
      </p>
      <div className="mt-8 rounded-2xl border border-border bg-card p-5 text-left sm:p-7">
        {children}
      </div>
    </div>
  );
}


