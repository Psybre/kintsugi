import { afterEach, describe, expect, it, vi } from "vitest";
import { blobIdFromU256 } from "../src/blobId";
import { getBlobObject } from "../src/verify/sui";

afterEach(() => vi.restoreAllMocks());

describe("sui blob object reader", () => {
  it("parses a Blob object from graphql", async () => {
    const u = "7558578729236760737772574985549163510144527952042186894214517452030804214668";
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ data: { object: { asMoveObject: { contents: { type: { repr: "0xd84::blob::Blob" }, json: { blob_id: u, certified_epoch: 563, storage: { start_epoch: 563, end_epoch: 639 }, deletable: true } } } } } }))));
    const o = await getBlobObject("http://x", "0x91cd");
    expect(o).toMatchObject({ exists: true, certifiedEpoch: 563, endEpoch: 639, walrusPackage: "0xd84" });
    expect(blobIdFromU256(o.blobIdU256!)).toBe("jMO7zmceWyo_nPZA3cmOLZrQYiWf-NHlmW0gIQMBthA");
  });
  it("reports a deleted object", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ data: { object: null } }))));
    expect((await getBlobObject("http://x", "0x91cd")).exists).toBe(false);
  });
  it("rejects injection in object ids", async () => {
    await expect(getBlobObject("http://x", '0x1"){x}')).rejects.toThrow();
  });
});
