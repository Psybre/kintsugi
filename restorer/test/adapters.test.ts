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
    const e = normaliseEntry(3, {
      name: "shard-03",
      publicHead: "1",
      revisions: [
        { blobRef: { blobObjectId: "0x1" }, author: "0xa", contentType: "image/png" },
        { blobRef: { blobObjectId: "0x2" }, author: "0xb" },
      ],
    });
    expect(e.revisions.map((r) => r.blobObjectId)).toEqual(["0x1", "0x2"]);
    expect(e.publicHead).toBe(1);
  });
});
