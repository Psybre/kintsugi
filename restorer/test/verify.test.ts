import { beforeEach, describe, expect, it, vi } from "vitest";
import { restore, pendingArc, RestoreFailure, type Deps } from "../src/verify";
import { blobIdToBytes32, bytesToBlobId } from "@kintsugi/shared";

const blobId = bytesToBlobId(Uint8Array.from({ length: 32 }, (_, i) => i + 1));
const frag: any = { id: 7, slug: "shard-07", entryId: 6, originalBlobId: blobId, originalObjectId: "0x01", sha256: "ab".repeat(32), epochsAtSeed: 5, mortal: false };
const rescuer = ("0x" + "11".repeat(20)) as `0x${string}`;

const mk = (o: Partial<Deps> = {}): Deps => ({
  computeBlobId: async () => blobId,
  headAggregator: async () => false,
  blobStatus: vi.fn(async (id: string) => ({ certified: id === blobId && false, endEpoch: undefined })) as any,
  readAggregator: async () => new Uint8Array([1]),
  sha256: () => "ab".repeat(32),
  publishDirect: async () => ({ revisionIndex: 1 }),
  entryGet: async () => ({ revisions: [{ blobObjectId: "0x01" }, { blobObjectId: "0x02", author: "0xauth" }] }),
  release: async () => ({ txHash: ("0x" + "cd".repeat(32)) as any, amount: 2_000_000n }),
  ...o,
});
// broken before publish, certified after
const brokenThenCertified = () => {
  let published = false;
  return mk({
    publishDirect: async () => ((published = true), { revisionIndex: 1 }),
    blobStatus: async () => ({ certified: published, endEpoch: published ? 99 : undefined }),
  });
};

describe("arc retry", () => {
  it("retries only Arc after a failed payout, without a second Morse publish", async () => {
    pendingArc.clear();
    let fail = true;
    const base = brokenThenCertified();
    const publishDirect = vi.fn(base.publishDirect);
    let alive = false;
    const d: Deps = {
      ...base,
      publishDirect: async (...a) => ((alive = true), publishDirect(...a)),
      headAggregator: async () => alive,
      blobStatus: async () => ({ certified: alive, endEpoch: alive ? 99 : undefined }),
      release: async () => { if (fail) throw new Error("rpc down"); return { txHash: ("0x" + "ab".repeat(32)) as any, amount: 1n }; },
    };
    await expect(restore(d, { fragment: frag, file: "x", rescuer })).rejects.toMatchObject({ body: { code: "ARC_FAILED" } });
    fail = false;
    const r = await restore(d, { fragment: frag, file: "x", rescuer });
    expect(r.ok).toBe(true);
    expect(publishDirect).toHaveBeenCalledTimes(1);
    expect(pendingArc.size).toBe(0);
  });
  it("does not let another rescuer collect a pending payout", async () => {
    pendingArc.clear();
    pendingArc.set(7, { rescuer: rescuer, revisionIndex: 1, objectId: "0x02", endEpoch: 9, sha: "ab".repeat(32) });
    const other = ("0x" + "22".repeat(20)) as `0x${string}`;
    await expect(restore(mk(), { fragment: frag, file: "x", rescuer: other })).rejects.toMatchObject({ body: { code: "NOT_BROKEN" } });
  });
});

describe("restore pipeline", () => {
  beforeEach(() => pendingArc.clear());
  it("passes the bytes32 of the blob id computed from the uploaded file to release()", async () => {
    const release = vi.fn(async () => ({ txHash: ("0x" + "cd".repeat(32)) as any, amount: 1n }));
    const d = { ...brokenThenCertified(), release: release as any };
    const r = await restore(d, { fragment: frag, file: "x.png", rescuer });
    const computedHex = blobIdToBytes32(blobId);
    expect((release.mock.calls[0] as any)[0].blobIdHex).toBe(computedHex);
    expect(r.blobIdHex).toBe(computedHex);
  });
  it("happy path", async () => {
    const r = await restore(brokenThenCertified(), { fragment: frag, file: "x.png", rescuer });
    expect(r.steps).toEqual(["computeBlobId", "blobIdMatch", "morseRevision", "certified", "readback", "arcRelease"]);
    expect(r.sui.newObjectId).toBe("0x02");
    expect(r.arc.amount).toBe("2000000");
  });
  it("rejects a foreign shard before touching Morse", async () => {
    const publishDirect = vi.fn();
    const d = mk({ computeBlobId: async () => bytesToBlobId(new Uint8Array(32).fill(9)), publishDirect: publishDirect as any });
    await expect(restore(d, { fragment: frag, file: "x", rescuer })).rejects.toMatchObject({ httpStatus: 409, body: { code: "FOREIGN_SHARD" } });
    expect(publishDirect).not.toHaveBeenCalled();
  });
  it("refuses when the shard is not broken", async () => {
    const d = mk({ headAggregator: async () => true, blobStatus: async () => ({ certified: true, endEpoch: 50 }) });
    await expect(restore(d, { fragment: frag, file: "x", rescuer })).rejects.toMatchObject({ body: { code: "NOT_BROKEN" } });
  });
  it("detects readback mismatch and does not pay", async () => {
    const release = vi.fn();
    const d = { ...brokenThenCertified(), sha256: () => "00".repeat(32), release: release as any };
    await expect(restore(d, { fragment: frag, file: "x", rescuer })).rejects.toMatchObject({ body: { code: "READBACK_MISMATCH" } });
    expect(release).not.toHaveBeenCalled();
  });
  it("reports ARC_FAILED with completed steps", async () => {
    const d = { ...brokenThenCertified(), release: async () => { throw new Error("boom"); } };
    const e = (await restore(d, { fragment: frag, file: "x", rescuer }).catch((x) => x)) as RestoreFailure;
    expect(e.body.code).toBe("ARC_FAILED");
    expect(e.body.completed).toContain("readback");
  });
});
