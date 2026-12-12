import Link from "next/link";

import { PageShell } from "@/components/page-shell";

export default function ArtworkPage() {
  return (
    <PageShell eyebrow="Kintsugi #1 · Arc testnet" title="Walrus forgets. People remember.">
      <section className="grid items-center gap-8 lg:grid-cols-[1fr_22rem]">
        <div className="lacquer-panel flex aspect-square items-center justify-center rounded-sm p-10">
          <div className="text-center">
            <div className="mx-auto mb-8 h-48 w-72 rounded-b-[48%] border border-gold/30 bg-gradient-to-br from-slate-500/30 to-slate-950 shadow-gold" />
            <p className="text-sm text-parchment/45">The twelve-shard vessel is being assembled.</p>
          </div>
        </div>
        <aside className="space-y-8">
          <p className="font-serif text-3xl leading-tight text-parchment">Every file has a death date.</p>
          <p className="leading-7 text-parchment/60">
            Patrons pledge USDC to rescue a shard. Whoever kept the exact bytes can return it, restore its Morse history,
            and collect the pool on Arc.
          </p>
          <Link href="/fragment/7" className="inline-flex border-b border-gold pb-1 text-xs uppercase tracking-[0.22em] text-gold">
            Inspect a shard
          </Link>
        </aside>
      </section>
    </PageShell>
  );
}
