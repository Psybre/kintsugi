import { PageShell } from "@/components/page-shell";
import Link from "next/link";

const shards = Array.from({ length: 12 }, (_, index) => ({
  id: index + 1,
  mortal: index < 6,
  restored: index === 6,
  broken: index === 2,
}));

export default function HistoryPage() {
  return (
    <PageShell eyebrow="Public memory" title="The vessel keeps every scar.">
      <div className="space-y-3">
        {shards.map((shard) => (
          <article className="lacquer-panel grid gap-5 rounded-sm p-6 md:grid-cols-[8rem_1fr_auto] md:items-center" key={shard.id}>
            <div>
              <p className="text-[0.62rem] uppercase tracking-[0.2em] text-gold/65">Piece</p>
              <h2 className="mt-1 font-serif text-3xl">Shard {String(shard.id).padStart(2, "0")}</h2>
            </div>
            <ol className="flex flex-wrap items-center gap-2 text-xs text-parchment/55">
              <li className="rounded-full border border-parchment/15 px-3 py-1.5">Seeded · rev 0</li>
              <li aria-hidden className="text-gold/35">→</li>
              <li className={`rounded-full border px-3 py-1.5 ${shard.broken || shard.restored ? "border-red-300/25 text-red-200" : "border-parchment/10 text-parchment/30"}`}>
                {shard.mortal ? "Natural expiry" : "Storage break"}
              </li>
              {shard.restored ? <><li aria-hidden className="text-gold/35">→</li><li className="rounded-full border border-gold/30 px-3 py-1.5 text-gold shadow-gold">Restored · rev 1</li></> : null}
            </ol>
            <div className="flex gap-4 text-[0.65rem] uppercase tracking-[0.16em]">
              <Link className="text-parchment/45 hover:text-gold" href={`/fragment/${shard.id}`}>Details</Link>
              {shard.restored ? <Link className="text-gold" href={`/verify/${shard.id}`}>Verify seam</Link> : null}
            </div>
          </article>
        ))}
      </div>
    </PageShell>
  );
}
