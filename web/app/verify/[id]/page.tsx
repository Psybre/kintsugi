import { PageShell } from "@/components/page-shell";
import { VerificationPanel } from "@/components/verification-panel";
import { mockVerificationReport } from "@/lib/mock-verification";

export default async function VerifyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const fragmentId = Number(id);
  const report = mockVerificationReport(Number.isInteger(fragmentId) ? fragmentId : 0);
  return (
    <PageShell eyebrow={`Verification · Shard ${id}`} title="One seam. Three public proofs.">
      <VerificationPanel report={report} />
    </PageShell>
  );
}
