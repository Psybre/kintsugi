import { afterEach, describe, expect, it, vi } from "vitest";
import { findLatestLog, getLogsChunked } from "../src/verify/logs";
import { MorseUnavailable, morseReaderFor, restorerMorseReader } from "../src/verify";

afterEach(() => vi.unstubAllGlobals());

const ev: any = { type: "event", name: "Mended", inputs: [] };
const addr = "0x0000000000000000000000000000000000000001" as const;

/** Fake client: logs at given blocks, optional 429s before answering. */
function fakePub(tip: bigint, logBlocks: bigint[], fail429 = 0) {
  const calls: [bigint, bigint][] = [];
  let failures = fail429;
  return {
    calls,
    getBlockNumber: async () => tip,
    getLogs: async ({ fromBlock, toBlock }: { fromBlock: bigint; toBlock: bigint }) => {
      if (failures-- > 0) throw new Error("HTTP request failed. Status: 429");
      calls.push([fromBlock, toBlock]);
      return logBlocks.filter((b) => b >= fromBlock && b <= toBlock).map((b) => ({ blockNumber: b }));
    },
  } as any;
}

describe("arc log reads", () => {
  it("finds the newest log from the tip without scanning from the deploy block", async () => {
    const pub = fakePub(77_020_000n, [76_900_000n, 77_010_537n]);
    const l = await findLatestLog(pub, { address: addr, event: ev, fromBlock: 76_868_046n });
    expect(l.blockNumber).toBe(77_010_537n);
    expect(pub.calls.length).toBe(2);
    for (const [a, b] of pub.calls) expect(b - a).toBeLessThan(10_000n);
  });
  it("returns undefined only after reading the whole range", async () => {
    const pub = fakePub(76_900_000n, []);
    expect(await findLatestLog(pub, { address: addr, event: ev, fromBlock: 76_868_046n })).toBeUndefined();
    expect(pub.calls.at(-1)![0]).toBe(76_868_046n);
  });
  it("retries a 429 instead of reporting no events", async () => {
    const pub = fakePub(76_870_000n, [76_869_000n], 2);
    const l = await getLogsChunked(pub, { address: addr, event: ev, fromBlock: 76_868_046n, retries: 3 });
    expect(l).toHaveLength(1);
  });
  it("throws when the RPC keeps failing", async () => {
    const pub = fakePub(76_870_000n, [76_869_000n], 99);
    await expect(findLatestLog(pub, { address: addr, event: ev, fromBlock: 76_868_046n, retries: 1 })).rejects.toThrow(/429/);
  });
});

describe("morse reader availability", () => {
  it("no reader for a localhost restorer seen from a public page", () => {
    expect(morseReaderFor("http://localhost:8787", "kintsugi.vercel.app")).toBeUndefined();
    expect(morseReaderFor(undefined, "kintsugi.vercel.app")).toBeUndefined();
    expect(morseReaderFor("http://localhost:8787", "localhost")).toBeTypeOf("function");
  });
  it("an unreachable restorer is unavailable, not a failure", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    await expect(restorerMorseReader("http://localhost:8787")(0)).rejects.toBeInstanceOf(MorseUnavailable);
  });
});
