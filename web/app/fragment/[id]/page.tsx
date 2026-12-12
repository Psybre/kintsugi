import { FragmentDetail } from "@/components/fragment-detail";
import { PageShell } from "@/components/page-shell";

export default async function FragmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const fragmentId = Number(id);
  return (
    <PageShell eyebrow={`Shard ${id}`} title="A piece waiting to be remembered.">
      <FragmentDetail fragmentId={Number.isInteger(fragmentId) ? fragmentId : 0} />
    </PageShell>
  );
}
