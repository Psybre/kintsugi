import { arcTestnet, kintsugiRescueAbi, type Fragment, type FragmentState } from "@kintsugi/shared";
import { createPublicClient, formatUnits, http, parseAbiItem, type Address } from "viem";

const CACHE_TTL = 10_000;

export interface LiveStateOptions {
  aggregatorUrl: string;
  suiRpcUrl: string;
  rescueAddress?: Address;
  force?: boolean;
}

interface CacheEntry {
  expiresAt: number;
  states: FragmentState[];
}

let cache: CacheEntry | undefined;

function fieldAsNumber(value: unknown): number | undefined {
  if (typeof value === "number") return value;
  if (typeof value === "string" && /^\d+$/.test(value)) return Number(value);
  return undefined;
}

async function suiEndEpoch(rpcUrl: string, objectId: string): Promise<number | undefined> {
  const response = await fetch(rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: objectId,
      method: "sui_getObject",
      params: [objectId, { showContent: true }],
    }),
  });
  if (!response.ok) return undefined;
  const json = (await response.json()) as {
    result?: { data?: { content?: { fields?: { end_epoch?: unknown; endEpoch?: unknown } } } };
  };
  const fields = json.result?.data?.content?.fields;
  return fieldAsNumber(fields?.end_epoch ?? fields?.endEpoch);
}

async function arcState(fragmentId: number, rescueAddress?: Address) {
  if (!rescueAddress) return { pool: "0", patrons: 0, restorations: 0, restored: false };
  const client = createPublicClient({
    chain: arcTestnet,
    transport: http(process.env.NEXT_PUBLIC_ARC_RPC ?? arcTestnet.rpcUrls.default.http[0]),
  });
  const [pool, patrons, restorations, logs] = await Promise.all([
    client.readContract({ address: rescueAddress, abi: kintsugiRescueAbi, functionName: "pool", args: [BigInt(fragmentId)] }),
    client.readContract({ address: rescueAddress, abi: kintsugiRescueAbi, functionName: "patronCount", args: [BigInt(fragmentId)] }),
    client.readContract({ address: rescueAddress, abi: kintsugiRescueAbi, functionName: "restorations", args: [BigInt(fragmentId)] }),
    client.getLogs({
      address: rescueAddress,
      event: parseAbiItem("event Mended(uint256 indexed fragmentId,uint256 indexed cycle,address indexed rescuer,uint256 amount,bytes32 blobId,uint64 morseRevision,bytes32 suiObjectId,uint256 patrons)"),
      args: { fragmentId: BigInt(fragmentId) },
      fromBlock: "earliest",
      toBlock: "latest",
    }),
  ]);
  return {
    pool: formatUnits(pool, 6),
    patrons: Number(patrons),
    restorations: Number(restorations),
    restored: logs.length > 0,
  };
}

async function readFragment(fragment: Fragment, options: LiveStateOptions): Promise<FragmentState> {
  const blobUrl = `${options.aggregatorUrl.replace(/\/$/, "")}/v1/blobs/${fragment.originalBlobId}`;
  const [head, endEpoch, arc] = await Promise.all([
    fetch(blobUrl, { method: "HEAD", cache: "no-store" }).then((response) => response.ok).catch(() => false),
    suiEndEpoch(options.suiRpcUrl, fragment.originalObjectId).catch(() => fragment.endEpoch),
    arcState(fragment.id, options.rescueAddress).catch(() => ({ pool: "0", patrons: 0, restorations: 0, restored: false })),
  ]);

  return {
    id: fragment.id,
    slug: fragment.slug,
    status: arc.restored ? "RESTORED" : head ? "ALIVE" : "BROKEN",
    mortal: fragment.mortal,
    originalBlobId: fragment.originalBlobId,
    endEpoch,
    aggregatorServes: head,
    pool: arc.pool,
    patrons: arc.patrons,
    restorations: arc.restorations,
  };
}

export async function readLiveFragmentStates(fragments: Fragment[], options: LiveStateOptions): Promise<FragmentState[]> {
  const now = Date.now();
  if (!options.force && cache && cache.expiresAt > now) return cache.states;
  const states = await Promise.all(fragments.map((fragment) => readFragment(fragment, options)));
  cache = { states, expiresAt: now + CACHE_TTL };
  return states;
}
