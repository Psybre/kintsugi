import type { VerificationCheck, VerificationReport } from "@kintsugi/shared";

type CheckState = "ok" | "fail" | "unavailable";

// "unavailable" means the source could not be read (e.g. no public restorer for Morse): neutral, not a failure.
function checkState(check: VerificationCheck): CheckState {
  if (check.status) return check.status;
  return check.ok ? "ok" : "fail";
}

const mark = (check: VerificationCheck) => ({ ok: "✓", fail: "✗", unavailable: "—" })[checkState(check)];
const markTone = (check: VerificationCheck) =>
  ({ ok: "text-gold", fail: "text-parchment", unavailable: "text-parchment/55" })[checkState(check)];
const markLabel = (check: VerificationCheck) =>
  ({ ok: "Verified", fail: "Not verified", unavailable: "Not available" })[checkState(check)];

// Long hashes inside sentences are shortened for reading; the full value stays in the tooltip.
const tidy = (text: string) => text.replace(/0x[0-9a-fA-F]{24,}/g, (hex) => `${hex.slice(0, 10)}…${hex.slice(-6)}`);

function ProofColumn({ title, checks }: { title: string; checks: VerificationCheck[] }) {
  return (
    <section className="proof-layer">
      <h2>{title}</h2>
      <ul className="mt-6 space-y-5">
        {checks.map((check) => (
          <li className="grid grid-cols-[1.25rem_1fr] gap-3" key={check.label}>
            <span aria-label={markLabel(check)} className={`proof-mark ${markTone(check)}`} title={markLabel(check)}>
              {mark(check)}
            </span>
            <div className="min-w-0">
              <p className="text-sm text-parchment/85">
                {check.label}
                {checkState(check) === "unavailable" ? (
                  <span className="ml-2 text-xs text-parchment/50">not available</span>
                ) : null}
              </p>
              {check.detail ? <p className="proof-detail mt-1 text-xs leading-6" title={check.detail}>{tidy(check.detail)}</p> : null}
              {check.href ? (
                <a className="room-link room-link-gold mt-2" href={check.href} rel="noreferrer" target="_blank">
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
          <p className="room-label">Independent browser verification</p>
          <p className="mt-2 font-serif text-3xl text-parchment">Same content, new storage.</p>
        </div>
        <span className="room-label" data-restored={report.allOk}>
          {report.allOk ? "All proofs verified" : "Proofs pending"}
        </span>
      </div>
      <div className="proof-identities">
        <div className="proof-identity">
          <span className="room-label">Content identity</span>
          <strong>Same blob ID {sameBlob ? (sameBlob.ok ? "✓" : "✗") : "—"}</strong>
        </div>
        <div className="proof-identity">
          <span className="room-label">Storage identity</span>
          <strong>Different object ID {newStorage ? (newStorage.ok ? "✓" : "✗") : "—"}</strong>
        </div>
      </div>
      <div className="proof-columns">
        <ProofColumn checks={report.walrus} title="Walrus" />
        <ProofColumn checks={report.morse} title="Morse" />
        <ProofColumn checks={report.arc} title="Arc" />
      </div>
    </div>
  );
}
