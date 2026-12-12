// Browser-safe live state for the vessel grid. Same rules as restorer/src/state.ts:
// BROKEN = aggregator does not serve the blob OR the current Blob object is deleted/uncertified/expired.
// Sui is read through GraphQL (public JSON-RPC is deprecated). After a restoration the current Blob object is the one
// named by the newest Mended event, not the manifest's originalObjectId (deleted by the break).
import { createPublicClient, http, parseAbiItem, type Hex } from "viem";
import { kintsugiRescueAbi } from "../abi";
import type { Fragment } from "../manifest";
import { chainFor, type KintsugiNetwork } from "../networks";
import type { FragmentState } from "../types";
import { findLatestLog, withRetry } from "./logs";
import { getBlobObject, getWalrusEpoch, SUI_GRAPHQL } from "./sui";

export interface StateContext {
  /** Arc network of the rescue contract. */
  network: KintsugiNetwork;
  /** Walrus/Sui network of the shards. Defaults to `network`. */
  storageNetwork?: KintsugiNetwork;
  rescueAddress?: Hex;
  /** Deployment block of the rescue contract (config/deployments.*.json blockNumber). */
  fromBlock?: bigint;
  aggregatorUrl: string;
  arcRpc?: string;
  suiGraphql?: string;
  signal?: AbortSignal;
}

const mendedEvent = parseAbiItem(
  "event Mended(uint256 indexed fragmentId, uint256 indexed cycle, address indexed rescuer, uint256 amount, bytes32 blobId, uint64 morseRevision, bytes32 suiObjectId, uint256 patrons)",
);

/** Pure status rule, shared with tests. */
export function deriveStatus(p: {
  aggregatorServes: boolean;
  objectExists?: boolean;
  certified?: boolean;
  endEpoch?: number;
  currentEpoch?: number;
  restorations: number;
}): FragmentState["status"] {
  const expired = p.endEpoch !== undefined && p.currentEpoch !== undefined && p.endEpoch <= p.currentEpoch;
  const onChainDead = p.objectExists === false || p.certified === false || expired;
  if (!p.aggregatorServes || onChainDead) return "BROKEN";
  return p.restorations > 0 ? "RESTORED" : "ALIVE";
}

export async function readFragmentStates(fragments: Fragment[], ctx: StateContext): Promise<FragmentState[]> {
  const gqlUrl = ctx.suiGraphql ?? SUI_GRAPHQL[ctx.storageNetwork ?? ctx.network];
  const pub = createPublicClient({ chain: chainFor(ctx.network), transport: http(ctx.arcRpc) });
  const rescue = ctx.rescueAddress;

  // Arc, one fragment at a time (the public RPC answers 429 to bursts). The newest Mended event names the
  // current Blob object; it is looked up from the chain tip backwards, only when the shard was restored
  // (or when restorations() could not be read). An unreadable log is "unknown", never "no restoration".
  const arc: { chain?: Awaited<ReturnType<typeof readPool>>; mended?: any; mendedUnknown: boolean }[] = [];
  for (const f of fragments) {
    const chain = rescue ? await readPool(pub, rescue, f.id).catch(() => undefined) : undefined;
    let mended: any;
    let mendedUnknown = false;
    if (rescue && ctx.fromBlock !== undefined && (!chain || chain.restorations > 0n)) {
      try {
        mended = await findLatestLog(pub as any, { address: rescue, event: mendedEvent, args: { fragmentId: BigInt(f.id) }, fromBlock: ctx.fromBlock });
      } catch {
        mendedUnknown = true;
      }
    }
    arc.push({ chain, mended, mendedUnknown });
  }

  const objects = await Promise.all(
    fragments.map((f, i) => {
      const a = arc[i]!;
      const restored = (a.chain?.restorations ?? 0n) > 0n || !!a.mended;
      // Restored but the Mended log is unreadable: the original object is gone by design, so do not judge by it.
      if (restored && !a.mended && a.mendedUnknown) return Promise.resolve(undefined);
      const objectId = (a.mended?.args.suiObjectId as string | undefined) ?? f.originalObjectId;
      return getBlobObject(gqlUrl, objectId, ctx.signal).catch(() => undefined);
    }),
  );
  const pkg = objects.find((o) => o?.walrusPackage)?.walrusPackage;
  const epoch = pkg ? await getWalrusEpoch(gqlUrl, pkg, ctx.signal).catch(() => undefined) : undefined;

  return Promise.all(
    fragments.map(async (f, i): Promise<FragmentState> => {
      const { chain, mended } = arc[i]!;
      const obj = objects[i];
      const served = await fetch(`${ctx.aggregatorUrl.replace(/\/+$/, "")}/v1/blobs/${f.originalBlobId}`, {
        method: "HEAD",
        cache: "no-store",
        signal: ctx.signal,
      })
        .then((r) => r.ok)
        .catch(() => false);
      const restorations = chain ? Number(chain.restorations) : mended ? Number(mended.args.cycle ?? 1n) : 0;
      return {
        id: f.id,
        slug: f.slug,
        status: deriveStatus({
          aggregatorServes: served,
          objectExists: obj?.exists,
          certified: obj?.exists ? obj.certifiedEpoch !== undefined : undefined,
          endEpoch: obj?.endEpoch,
          currentEpoch: epoch,
          restorations,
        }),
        mortal: f.mortal,
        originalBlobId: f.originalBlobId,
        endEpoch: obj?.endEpoch ?? f.endEpoch,
        currentEpoch: epoch,
        aggregatorServes: served,
        pool: (chain?.pool ?? 0n).toString(),
        patrons: Number(chain?.patrons ?? 0n),
        restorations,
      };
    }),
  );
}

async function readPool(pub: any, address: Hex, id: number) {
  const args = [BigInt(id)] as const;
  const read = (functionName: "pool" | "patronCount" | "restorations") =>
    withRetry(() => pub.readContract({ address, abi: kintsugiRescueAbi, functionName, args }) as Promise<bigint>, 3);
  const [pool, patrons, restorations] = [await read("pool"), await read("patronCount"), await read("restorations")];
  return { pool, patrons, restorations };
}

