import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { restore, type Deps, type PendingPayout } from "../src/verify";
import { parseBlobStatus } from "../src/walrus";
import { blobIdToBytes32, bytesToBlobId } from "@kintsugi/shared";

// Real `walrus blob-status --json` output (walrus 1.62, shard 07 on mainnet): no end epoch anywhere.
const realStatus = JSON.parse(readFileSync(new URL("./fixtures/blob-status-deletable-1.62.json", import.meta.url), "utf8"));

const blobId = bytesToBlobId(Uint8Array.from({ length: 32 }, (_, i) => i + 1));
const u256 = BigInt("0x" + Buffer.from(Uint8Array.from({ length: 32 }, (_, i) => i + 1)).reverse().toString("hex")).toString();
const ORIG = "0x" + "01".repeat(32);
const NEW = "0x" + "55".repeat(32);
const frag: any = { id: 7, slug: "shard-07", entryId: 0, originalBlobId: blobId, originalObjectId: ORIG, sha256: "ab".repeat(32), epochsAtSeed: 2, mortal: false };
const rescuer = ("0x" + "11".repeat(20)) as `0x${string}`;
const tx = ("0x" + "cd".repeat(32)) as `0x${string}`;
const memStore = () => {
  const m = new Map<number, PendingPayout>();
  return { get: (i: number) => m.get(i), set: (i: number, p: PendingPayout) => void m.set(i, p), delete: (i: number) => void m.delete(i), m };
};

/** Shard 07 after its take: Morse head is revision 1 (NEW), the aggregator serves the blob, blob-status certified. */
const afterPublish = (o: Partial<Deps> = {}): Deps => ({
  computeBlobId: async () => blobId,
  headAggregator: async () => true,
  blobStatus: async () => parseBlobStatus(realStatus),
  readAggregator: async () => new Uint8Array([1]),
  sha256: () => "ab".repeat(32),
  publishDirect: vi.fn(async () => ({ revisionIndex: 2 })),
  entryGet: async () => ({ revisions: [{ blobObjectId: ORIG }, { blobObjectId: NEW, author: "0xauth" }] }),
  release: vi.fn(async () => ({ txHash: tx, amount: 2_000_000n })),
  blobObject: async (id) => ({ exists: id === NEW, blobIdU256: u256, certifiedEpoch: 45, endEpoch: 47 }),
  pending: memStore(),
  ...o,
});

describe("walrus 1.62 blob-status", () => {
  it("parses certified with no end epoch", () => {
    expect(parseBlobStatus(realStatus)).toMatchObject({ state: "deletable", certified: true, initialCertifiedEpoch: 45, endEpoch: undefined });
  });
  it("does not abort with NOT_CERTIFIED when blob-status has no end epoch", async () => {
    let published = false;
    const d = afterPublish({
      headAggregator: async () => published,
      publishDirect: async () => ((published = true), { revisionIndex: 1 }),
      blobObject: undefined,
      latestMended: async () => undefined,
      entryGet: async () => ({ revisions: published ? [{ blobObjectId: ORIG }, { blobObjectId: NEW }] : [{ blobObjectId: ORIG }] }),
    });
    const r = await restore(d, { fragment: frag, file: "x", rescuer });
    expect(r.steps).toContain("arcRelease");
    expect(r.sui).toMatchObject({ newObjectId: NEW, certifiedEpoch: 45, endEpoch: undefined });
  });
  it("takes the end epoch from the Blob object", async () => {
    let published = false;
    const d = afterPublish({
      headAggregator: async () => published,
      publishDirect: async () => ((published = true), { revisionIndex: 1 }),
      latestMended: async () => undefined,
      entryGet: async () => ({ revisions: published ? [{ blobObjectId: ORIG }, { blobObjectId: NEW }] : [{ blobObjectId: ORIG }] }),
    });
    expect((await restore(d, { fragment: frag, file: "x", rescuer })).sui.endEpoch).toBe(47);
  });
});

describe("arc-only retry from chain state (survives a restart)", () => {
  it("pays an unpaid Morse revision without publishing again, though the aggregator still serves the blob", async () => {
    const d = afterPublish({ latestMended: async () => undefined }); // fresh process: empty pending store
    const r = await restore(d, { fragment: frag, file: "x", rescuer });
    expect(d.publishDirect).not.toHaveBeenCalled();
    expect((d.release as any).mock.calls[0][0]).toMatchObject({ fragmentId: 7, morseRevision: 1, blobIdHex: blobIdToBytes32(blobId) });
    expect(r.morse.revisionIndex).toBe(1);
  });
  it("answers NOT_BROKEN once the newest Mended already names the Morse head (shard 07 now)", async () => {
    const d = afterPublish({ latestMended: async () => ({ suiObjectId: NEW as any, morseRevision: 1n, txHash: tx }) });
    await expect(restore(d, { fragment: frag, file: "x", rescuer })).rejects.toMatchObject({ body: { code: "NOT_BROKEN" } });
    expect(d.release).not.toHaveBeenCalled();
    expect(d.publishDirect).not.toHaveBeenCalled();
  });
  it("refuses to guess when Arc cannot be read", async () => {
    const d = afterPublish({ latestMended: async () => { throw new Error("429"); } });
    await expect(restore(d, { fragment: frag, file: "x", rescuer })).rejects.toMatchObject({ body: { code: "ARC_FAILED" } });
    expect(d.release).not.toHaveBeenCalled();
    expect(d.publishDirect).not.toHaveBeenCalled();
  });
  it("waits for certification instead of publishing a second copy", async () => {
    const d = afterPublish({ latestMended: async () => undefined, blobObject: async () => ({ exists: true, blobIdU256: u256 }) });
    await expect(restore(d, { fragment: frag, file: "x", rescuer })).rejects.toMatchObject({ body: { code: "NOT_CERTIFIED" } });
    expect(d.publishDirect).not.toHaveBeenCalled();
    expect(d.release).not.toHaveBeenCalled();
  });
  it("restores again when the unpaid copy was deleted", async () => {
    const d = afterPublish({ headAggregator: async () => false, latestMended: async () => undefined, blobObject: async () => ({ exists: false }) });
    await expect(restore(d, { fragment: frag, file: "x", rescuer })).rejects.toMatchObject({ body: { code: "NOT_CERTIFIED" } });
    expect(d.publishDirect).toHaveBeenCalledTimes(1);
  });
  it("refuses, without publishing, when Walrus status cannot be read", async () => {
    const d = afterPublish({ headAggregator: async () => false, latestMended: async () => ({ suiObjectId: NEW as any, morseRevision: 1n, txHash: tx }), blobStatus: async () => { throw new Error("invalid peer certificate: UnknownIssuer"); } });
    await expect(restore(d, { fragment: frag, file: "x", rescuer })).rejects.toMatchObject({ body: { code: "INTERNAL" } });
    expect(d.publishDirect).not.toHaveBeenCalled();
  });
  it("keeps a recorded payout for its rescuer", async () => {
    const store = memStore();
    store.set(7, { rescuer, revisionIndex: 1, objectId: NEW, sha: "ab".repeat(32) });
    const d = afterPublish({ latestMended: async () => undefined, pending: store });
    const other = ("0x" + "22".repeat(20)) as `0x${string}`;
    await expect(restore(d, { fragment: frag, file: "x", rescuer: other })).rejects.toMatchObject({ body: { code: "NOT_BROKEN" } });
    await restore(d, { fragment: frag, file: "x", rescuer });
    expect(store.m.size).toBe(0);
  });
});
