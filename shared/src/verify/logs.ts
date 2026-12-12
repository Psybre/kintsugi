import type { AbiEvent, Hex, PublicClient } from "viem";

/**
 * Arc's public RPC rejects eth_getLogs ranges above ~10k blocks ("requested range too large").
 * Reads [fromBlock, latest] in chunks with limited concurrency. Always pass the deployment block as fromBlock.
 */
export async function getLogsChunked<E extends AbiEvent>(
  pub: PublicClient,
  p: { address: Hex; event: E; args?: Record<string, unknown>; fromBlock: bigint; chunk?: bigint; concurrency?: number },
) {
  const chunk = p.chunk ?? 2000n;
  const latest = await pub.getBlockNumber();
  const ranges: [bigint, bigint][] = [];
  for (let s = p.fromBlock; s <= latest; s += chunk) ranges.push([s, s + chunk - 1n > latest ? latest : s + chunk - 1n]);
  const out: Awaited<ReturnType<PublicClient["getLogs"]>>[] = new Array(ranges.length);
  let next = 0;
  const worker = async () => {
    while (next < ranges.length) {
      const i = next++;
      const [fromBlock, toBlock] = ranges[i]!;
      out[i] = await pub.getLogs({ address: p.address, event: p.event as AbiEvent, args: p.args as any, fromBlock, toBlock });
    }
  };
  await Promise.all(Array.from({ length: Math.min(p.concurrency ?? 6, ranges.length) }, worker));
  return out.flat() as any[];
}
