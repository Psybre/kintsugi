import { FragmentDetail } from "@/components/fragment-detail";
import { PageShell } from "@/components/page-shell";

export default async function FragmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const fragmentId = Number(id);
  return (
    <PageShell eyebrow={`Shard ${id}`} title="Sponsor it before it dies. Return it if it does."
      lede="Patrons pledge USDC to this shard on Arc. If its storage dies, whoever kept the exact bytes returns them here and collects the pool.">
      <FragmentDetail fragmentId={Number.isInteger(fragmentId) ? fragmentId : 0} />
    </PageShell>
  );
}
