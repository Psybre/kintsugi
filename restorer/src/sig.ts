import { verifyMessage, type Hex } from "viem";

export const rescueMessage = (fragmentId: number, nonce: string) => `Kintsugi rescue: fragment ${fragmentId}, nonce ${nonce}`;

const NONCE_RE = /^[A-Za-z0-9_-]{8,64}$/;
const TTL_MS = 10 * 60_000;
const used = new Map<string, number>(); // nonce -> expiry (in-memory, single use)

function gc(now: number) {
  for (const [k, exp] of used) if (exp < now) used.delete(k);
}

export type SigResult = { ok: true } | { ok: false; reason: string };

/** Verifies the EIP-191 signature and consumes the nonce (single use). */
export async function checkRescuerSignature(a: { fragmentId: number; rescuer: Hex; nonce: string; signature: Hex }, now = Date.now()): Promise<SigResult> {
  if (!NONCE_RE.test(a.nonce)) return { ok: false, reason: "invalid nonce format" };
  gc(now);
  if (used.size >= 10_000) return { ok: false, reason: "too many pending nonces, retry later" };
  const key = `${a.rescuer.toLowerCase()}:${a.nonce}`;
  if (used.has(key)) return { ok: false, reason: "nonce already used" };
  let valid = false;
  try {
    valid = await verifyMessage({ address: a.rescuer, message: rescueMessage(a.fragmentId, a.nonce), signature: a.signature });
  } catch {
    valid = false;
  }
  if (!valid) return { ok: false, reason: "signature does not match rescuer" };
  used.set(key, now + TTL_MS); // consumed only after a valid signature
  return { ok: true };
}

export const _resetNonces = () => used.clear();
