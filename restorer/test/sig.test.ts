import { beforeEach, describe, expect, it } from "vitest";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { _resetNonces, checkRescuerSignature, rescueMessage } from "../src/sig";

const acct = privateKeyToAccount(generatePrivateKey());
beforeEach(_resetNonces);

describe("rescuer signature", () => {
  it("accepts a valid signature once, rejects replay", async () => {
    const nonce = "abcdefgh12345";
    const signature = await acct.signMessage({ message: rescueMessage(7, nonce) });
    const a = { fragmentId: 7, rescuer: acct.address, nonce, signature };
    expect((await checkRescuerSignature(a)).ok).toBe(true);
    expect(await checkRescuerSignature(a)).toEqual({ ok: false, reason: "nonce already used" });
  });
  it("rejects a signature for another fragment and does not burn the nonce", async () => {
    const nonce = "abcdefgh12345";
    const bad = await acct.signMessage({ message: rescueMessage(8, nonce) });
    expect((await checkRescuerSignature({ fragmentId: 7, rescuer: acct.address, nonce, signature: bad })).ok).toBe(false);
    const good = await acct.signMessage({ message: rescueMessage(7, nonce) });
    expect((await checkRescuerSignature({ fragmentId: 7, rescuer: acct.address, nonce, signature: good })).ok).toBe(true);
  });
  it("rejects malformed nonces and garbage signatures", async () => {
    expect((await checkRescuerSignature({ fragmentId: 1, rescuer: acct.address, nonce: "x", signature: "0x00" })).ok).toBe(false);
    expect((await checkRescuerSignature({ fragmentId: 1, rescuer: acct.address, nonce: "abcdefgh12", signature: "0xzz" as any })).ok).toBe(false);
  });
});
