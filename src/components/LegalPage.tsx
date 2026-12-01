export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <div className="mb-8 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        Placeholder. Have a lawyer review and replace this page before launch.
      </div>
      <h1 className="font-serif text-3xl font-semibold">{title}</h1>
      <p className="mt-2 text-sm text-stone-500">Last updated: [DATE]</p>
      <div className="mt-8 space-y-6 leading-relaxed text-stone-700 [&_h2]:mt-8 [&_h2]:font-semibold [&_h2]:text-stone-900">
        {children}
      </div>
    </div>
  );
}
