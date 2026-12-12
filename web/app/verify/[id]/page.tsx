import { PageShell } from "@/components/page-shell";

export default async function VerifyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <PageShell eyebrow={`Verification · Shard ${id}`} title="One seam. Three public proofs.">
      <div className="grid gap-px overflow-hidden border border-gold/15 bg-gold/15 md:grid-cols-3">
        {[
          ["Walrus", "Same content, new storage"],
          ["Morse", "Original and restored revisions"],
          ["Arc", "Pledge and payout events"],
        ].map(([name, copy]) => (
          <section key={name} className="bg-lacquer p-7">
            <h2 className="font-serif text-3xl text-gold">{name}</h2>
            <p className="mt-3 text-sm leading-6 text-parchment/55">{copy}</p>
          </section>
        ))}
      </div>
    </PageShell>
  );
}
