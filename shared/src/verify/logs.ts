import type { AbiEvent, Hex, PublicClient } from "viem";

/**
 * Arc's public RPC rejects eth_getLogs ranges of 10k blocks or more ("requested range too large")
 * and answers 429 when hit too fast. Every read here is retried with backoff, and a read that still
 * fails throws: callers must never read a failure as "no events".
 */
export const LOG_CHUNK = 9_000n;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function withRetry<T>(f: () => Promise<T>, retries = 4, baseMs = 500): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await f();
    } catch (e) {
      if (i >= retries) throw e;
      await sleep(baseMs * 2 ** i + Math.floor(Math.random() * 250));
    }
  }
}

interface LogQuery<E extends AbiEvent> {
  address: Hex;
  event: E;
  args?: Record<string, unknown>;
  fromBlock: bigint;
  chunk?: bigint;
  retries?: number;
}

const range = (pub: PublicClient, p: LogQuery<AbiEvent>, fromBlock: bigint, toBlock: bigint) =>
  withRetry(() => pub.getLogs({ address: p.address, event: p.event, args: p.args as any, fromBlock, toBlock }), p.retries);

/** All logs in [fromBlock, latest], in block order. Always pass the deployment block as fromBlock. */
export async function getLogsChunked<E extends AbiEvent>(pub: PublicClient, p: LogQuery<E> & { concurrency?: number }) {
  const chunk = p.chunk ?? LOG_CHUNK;
  const latest = await withRetry(() => pub.getBlockNumber(), p.retries);
  const ranges: [bigint, bigint][] = [];
  for (let s = p.fromBlock; s <= latest; s += chunk) ranges.push([s, s + chunk - 1n > latest ? latest : s + chunk - 1n]);
  const out: unknown[][] = new Array(ranges.length);
  let next = 0;
  const worker = async () => {
    while (next < ranges.length) {
      const i = next++;
      const [a, b] = ranges[i]!;
      out[i] = await range(pub, p as LogQuery<AbiEvent>, a, b);
    }
  };
  await Promise.all(Array.from({ length: Math.min(p.concurrency ?? 2, ranges.length) }, worker));
  return out.flat() as any[];
}

/**
 * Newest matching log, scanning back from the chain tip one chunk at a time and stopping at the first hit.
 * A restoration near the tip costs one or two calls instead of a full scan from the deployment block.
 * Returns undefined only when the whole range was read and nothing matched.
 */
export async function findLatestLog<E extends AbiEvent>(pub: PublicClient, p: LogQuery<E>): Promise<any | undefined> {
  const chunk = p.chunk ?? LOG_CHUNK;
  let to = await withRetry(() => pub.getBlockNumber(), p.retries);
  while (to >= p.fromBlock) {
    const from = to - chunk + 1n > p.fromBlock ? to - chunk + 1n : p.fromBlock;
    const logs = await range(pub, p as LogQuery<AbiEvent>, from, to);
    if (logs.length) return logs[logs.length - 1];
    to = from - 1n;
  }
  return undefined;
}
