import type { ReactNode } from "react";

export function PageShell({ eyebrow, title, children }: { eyebrow: string; title: string; children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-7xl px-5 pb-20 pt-12 lg:px-10">
      <p className="mb-4 text-xs uppercase tracking-[0.28em] text-gold/75">{eyebrow}</p>
      <h1 className="max-w-4xl font-serif text-5xl leading-[0.95] text-parchment md:text-7xl">{title}</h1>
      <div className="mt-12">{children}</div>
    </main>
  );
}
