import type { VerificationCheck, VerificationReport } from "@kintsugi/shared";

type CheckState = "ok" | "fail" | "unavailable";

// "unavailable" means the source could not be read (e.g. no public restorer for Morse): neutral, not a failure.
function checkState(check: VerificationCheck): CheckState {
  if (check.status) return check.status;
  return check.ok ? "ok" : "fail";
}

const mark = (check: VerificationCheck) => ({ ok: "✓", fail: "✗", unavailable: "—" })[checkState(check)];
const markTone = (check: VerificationCheck) =>
  ({ ok: "text-emerald-300", fail: "text-red-300", unavailable: "text-parchment/40" })[checkState(check)];
const markLabel = (check: VerificationCheck) =>
  ({ ok: "Verified", fail: "Not verified", unavailable: "Not available" })[checkState(check)];

function ProofColumn({ title, checks }: { title: string; checks: VerificationCheck[] }) {
  return (
    <section className="bg-lacquer p-6 md:p-7">
      <h2 className="font-serif text-3xl text-gold">{title}</h2>
      <ul className="mt-6 space-y-5">
        {checks.map((check) => (
          <li className="grid grid-cols-[1.25rem_1fr] gap-3" key={check.label}>
            <span aria-label={markLabel(check)} className={markTone(check)} title={markLabel(check)}>
              {mark(check)}
            </span>
            <div>
              <p className="text-sm text-parchment/85">
                {check.label}
                {checkState(check) === "unavailable" ? (
                  <span className="ml-2 text-[0.65rem] uppercase tracking-[0.16em] text-parchment/40">not available</span>
                ) : null}
              </p>
              {check.detail ? <p className="mt-1 text-xs leading-5 text-parchment/40">{check.detail}</p> : null}
              {check.href ? (
                <a className="mt-2 inline-block text-[0.65rem] uppercase tracking-[0.16em] text-gold hover:underline" href={check.href} rel="noreferrer" target="_blank">
                  Open public proof ↗
                </a>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function VerificationPanel({ report }: { report: VerificationReport }) {
  const sameBlob = report.walrus.find(({ label }) => label === "Restored blob ID equals the original blob ID" || label === "Original and restored blob IDs match");
  const newStorage = report.walrus.find(({ label }) => label === "New Sui object ID (same content, new storage)" || label === "Storage object changed");
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-gold/65">Independent browser verification</p>
          <p className="mt-2 font-serif text-2xl text-parchment">Same content, new storage.</p>
        </div>
        <span className={`rounded-full border px-3 py-1 text-[0.65rem] uppercase tracking-[0.16em] ${report.allOk ? "border-emerald-300/30 text-emerald-200" : "border-amber-300/30 text-amber-200"}`}>
          {report.allOk ? "All proofs verified" : "Proofs pending"}
        </span>
      </div>
      <div className="mb-5 grid gap-px border border-gold/15 bg-gold/15 sm:grid-cols-[1fr_auto_1fr] sm:items-stretch">
        <div className="bg-ink p-4">
          <span className="text-[0.62rem] uppercase tracking-[0.18em] text-parchment/35">Content identity</span>
          <strong className="mt-2 block font-serif text-xl text-parchment">Same blob ID {sameBlob ? (sameBlob.ok ? "✓" : "✗") : "—"}</strong>
        </div>
        <div className="flex items-center justify-center bg-ink px-4 font-serif text-2xl text-gold">→</div>
        <div className="bg-ink p-4">
          <span className="text-[0.62rem] uppercase tracking-[0.18em] text-parchment/35">Storage identity</span>
          <strong className="mt-2 block font-serif text-xl text-parchment">Different object ID {newStorage ? (newStorage.ok ? "✓" : "✗") : "—"}</strong>
        </div>
      </div>
      <div className="grid gap-px overflow-hidden border border-gold/15 bg-gold/15 md:grid-cols-3">
        <ProofColumn checks={report.walrus} title="Walrus" />
        <ProofColumn checks={report.morse} title="Morse" />
        <ProofColumn checks={report.arc} title="Arc" />
      </div>
    </div>
  );
}
