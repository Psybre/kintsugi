import type { VerificationReport } from "@kintsugi/shared";

export function mockVerificationReport(fragmentId: number): VerificationReport {
  return {
    fragmentId,
    allOk: false,
    walrus: [
      { label: "Original and restored blob IDs match", ok: true, detail: "Same content identity" },
      { label: "Storage object changed", ok: true, detail: "Same content, new storage", href: "https://suiscan.xyz/testnet" },
      { label: "Restored blob is certified", ok: false, detail: "Waiting for the testnet seed", href: "https://aggregator.walrus-testnet.walrus.space" },
    ],
    morse: [
      { label: "Restoration revision exists", ok: true, detail: "Revision #1 points to the restored blob" },
      { label: "Original revision remains visible", ok: true, detail: "Revision #0 is immutable" },
      { label: "Revision author is public", ok: false, detail: "Waiting for the Morse entry" },
    ],
    arc: [
      { label: "Mended event found", ok: true, detail: "Rescuer and patron count are recorded", href: "https://testnet.arcscan.app/address/0xa6A6A1608f53cf15091C4b23B6777E70D70f4E46" },
      { label: "Event blob ID matches Walrus", ok: true, detail: "Checked as bytes32 by the contract" },
      { label: "USDC payout confirmed", ok: false, detail: "Waiting for the first live restoration" },
    ],
  };
}
