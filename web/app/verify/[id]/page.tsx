import { PageShell } from "@/components/page-shell";
import { SeamVerification } from "@/components/seam-verification";

export default async function VerifyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const fragmentId = Number(id);
  const safeFragmentId = Number.isInteger(fragmentId) ? fragmentId : 0;
  return (
    <PageShell eyebrow={`Verification · Shard ${id}`} title="One seam. Three public proofs."
      lede="Everything below is read live, in your browser, from Walrus, Sui and Arc. Every check links to a public explorer you can open yourself.">
      <SeamVerification fragmentId={safeFragmentId} />
    </PageShell>
  );
}
