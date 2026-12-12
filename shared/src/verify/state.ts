// Browser-safe live state for the vessel grid. Same rules as restorer/src/state.ts:
// BROKEN = aggregator does not serve the blob OR the current Blob object is deleted/uncertified/expired.
// Sui is read through GraphQL (public JSON-RPC is deprecated) and Arc logs in chunks from the deploy block.
import { createPublicClient, http, parseAbiItem, type Hex } from "viem";
import { kintsugiRescueAbi } from "../abi";
import type { Fragment } from "../manifest";
import { chainFor, type KintsugiNetwork } from "../networks";
import type { FragmentState } from "../types";
import { getLogsChunked } from "./logs";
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

  // One chunked log scan for all fragments: latest Mended per fragment gives the current Blob object.
  const latestObject = new Map<number, string>();
  if (ctx.rescueAddress && ctx.fromBlock !== undefined) {
    const logs = await getLogsChunked(pub, { address: ctx.rescueAddress, event: mendedEvent, fromBlock: ctx.fromBlock }).catch(
      () => [],
    );
    for (const l of logs as any[]) latestObject.set(Number(l.args.fragmentId), l.args.suiObjectId as string);
  }

  const first = fragments[0] ? await getBlobObject(gqlUrl, fragments[0].originalObjectId, ctx.signal).catch(() => undefined) : undefined;
  const epoch = first?.walrusPackage
    ? await getWalrusEpoch(gqlUrl, first.walrusPackage, ctx.signal).catch(() => undefined)
    : undefined;

  return Promise.all(
    fragments.map(async (f): Promise<FragmentState> => {
      const objectId = latestObject.get(f.id) ?? f.originalObjectId;
      const [served, obj, chain] = await Promise.all([
        fetch(`${ctx.aggregatorUrl.replace(/\/+$/, "")}/v1/blobs/${f.originalBlobId}`, {
          method: "HEAD",
          cache: "no-store",
          signal: ctx.signal,
        })
          .then((r) => r.ok)
          .catch(() => false),
        getBlobObject(gqlUrl, objectId, ctx.signal).catch(() => undefined),
        ctx.rescueAddress ? readPool(pub, ctx.rescueAddress, f.id).catch(() => undefined) : Promise.resolve(undefined),
      ]);
      const restorations = Number(chain?.restorations ?? 0n);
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
  const [pool, patrons, restorations] = await Promise.all([
    pub.readContract({ address, abi: kintsugiRescueAbi, functionName: "pool", args }) as Promise<bigint>,
    pub.readContract({ address, abi: kintsugiRescueAbi, functionName: "patronCount", args }) as Promise<bigint>,
    pub.readContract({ address, abi: kintsugiRescueAbi, functionName: "restorations", args }) as Promise<bigint>,
  ]);
  return { pool, patrons, restorations };
}

