import { PageShell } from "@/components/page-shell";
import { ReturnShard } from "@/components/return-shard";
import { SponsorForm } from "@/components/sponsor-form";

export default async function FragmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const fragmentId = Number(id);
  return (
    <PageShell eyebrow={`Shard ${id}`} title="A piece waiting to be remembered.">
      <section className="lacquer-panel max-w-xl rounded-sm p-8">
        <p className="text-sm uppercase tracking-[0.2em] text-gold">State · Pending live data</p>
        <p className="mt-5 max-w-xl leading-7 text-parchment/60">
          Epoch, rescue pool, patrons, and return controls will appear here as the public network records arrive.
        </p>
        <div className="mt-8"><SponsorForm fragmentId={Number.isInteger(fragmentId) ? fragmentId : 0} /></div>
        <ReturnShard broken={fragmentId === 3} fragmentId={Number.isInteger(fragmentId) ? fragmentId : 0} />
      </section>
    </PageShell>
  );
}
