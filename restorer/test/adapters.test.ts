import { describe, expect, it } from "vitest";
import { findKey, parseJsonOutput } from "../src/exec";
import { normaliseEntry } from "../src/morse";

describe("cli output parsing", () => {
  it("tolerates log lines before JSON", () => {
    expect(parseJsonOutput("t", 'Uploading...\n{"entryId":"0xabc"}')).toEqual({ entryId: "0xabc" });
  });
  it("findKey is snake/camel agnostic and deep", () => {
    expect(findKey({ a: { end_epoch: 9 } }, "endEpoch")).toBe(9);
  });
  it("normalises entry revisions", () => {
    // Real CLI 0.14 shape: each revision has its own numeric `id` next to blobRef.
    const e = normaliseEntry(3, {
      id: "3",
      name: "shard-03",
      publicHead: "1",
      draftHead: null,
      revisions: [
        { id: "0", blobRef: { kind: "blob", blobObjectId: "0x1" }, author: "0xa", contentType: "image/png", encrypted: false },
        { id: "1", blobRef: { kind: "blob", blobObjectId: "0x2" }, author: "0xb", contentType: "image/png", encrypted: false },
      ],
    });
    expect(e.revisions.map((r) => r.blobObjectId)).toEqual(["0x1", "0x2"]);
    expect(e.revisions.map((r) => r.index)).toEqual([0, 1]);
    expect(e.publicHead).toBe(1);
  });
  it("never mistakes a revision id for its blob object", () => {
    const e = normaliseEntry(1, { revisions: [{ id: 7, blobRef: { kind: "quilt" } }] });
    expect(e.revisions[0]!.blobObjectId).toBeUndefined();
    expect(e.revisions[0]!.index).toBe(7);
  });
});
