import { describe, expect, it } from "vitest";
import { deriveStatus } from "../src/verify/state";

const base = { aggregatorServes: true, objectExists: true, certified: true, endEpoch: 615, currentEpoch: 609, restorations: 0 };

describe("deriveStatus", () => {
  it("alive when served, certified and not expired", () => expect(deriveStatus(base)).toBe("ALIVE"));
  it("restored once restorations > 0 and alive", () => expect(deriveStatus({ ...base, restorations: 1 })).toBe("RESTORED"));
  it("broken when the aggregator 404s", () => expect(deriveStatus({ ...base, aggregatorServes: false })).toBe("BROKEN"));
  it("broken when the Blob object is deleted, even if the aggregator still caches it", () =>
    expect(deriveStatus({ ...base, objectExists: false })).toBe("BROKEN"));
  it("broken at the end epoch", () => expect(deriveStatus({ ...base, endEpoch: 609 })).toBe("BROKEN"));
  it("broken when a restored shard is deleted again", () =>
    expect(deriveStatus({ ...base, restorations: 1, objectExists: false })).toBe("BROKEN"));
  it("unknown chain data does not mark it broken", () =>
    expect(deriveStatus({ aggregatorServes: true, restorations: 0 })).toBe("ALIVE"));
});
