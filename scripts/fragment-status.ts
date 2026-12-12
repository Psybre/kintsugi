/**
 * Live shard status. BROKEN matches shared/src/verify/state.ts:
 * the aggregator does not serve the blob, or the Blob object is
 * deleted, uncertified, or expired on chain.
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseManifest, type Fragment, type Manifest } from "../shared/src/manifest.ts";
import { getBlobObject, getWalrusEpoch, SUI_GRAPHQL } from "../shared/src/verify/sui.ts";

/** Same rule as deriveStatus in shared/src/verify/state.ts. */
function deriveStatus(p: {
  aggregatorServes: boolean;
  objectExists?: boolean;
  certified?: boolean;
  endEpoch?: number;
  currentEpoch?: number;
  restorations: number;
}): "ALIVE" | "BROKEN" | "RESTORED" {
  const expired = p.endEpoch !== undefined && p.currentEpoch !== undefined && p.endEpoch <= p.currentEpoch;
  const onChainDead = p.objectExists === false || p.certified === false || expired;
  if (!p.aggregatorServes || onChainDead) return "BROKEN";
  return p.restorations > 0 ? "RESTORED" : "ALIVE";
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export function repoRoot(): string {
  return root;
}

export function loadEnv(): void {
  const text = readFileSync(resolve(root, ".env"), "utf8");
  for (const line of text.split(/\n/)) {
    if (!line || line.startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i < 1) continue;
    const key = line.slice(0, i);
    if (process.env[key] === undefined) process.env[key] = line.slice(i + 1).trim();
  }
}

export function loadManifest(net = process.env.KINTSUGI_NETWORK === "mainnet" ? "mainnet" : "testnet"): Manifest {
  const path = resolve(root, "config", `fragments.${net}.json`);
  return parseManifest(JSON.parse(readFileSync(path, "utf8")));
}

export interface ShardStatus {
  id: number;
  slug: string;
  mortal: boolean;
  blobId: string;
  objectId: string;
  aggregatorStatus: number | "error";
  objectExists: boolean;
  endEpoch?: number;
  currentEpoch?: number;
  status: "ALIVE" | "BROKEN" | "RESTORED";
}

export async function shardStatus(fragment: Fragment, network: "testnet" | "mainnet"): Promise<ShardStatus> {
  const aggregator = (process.env.WALRUS_AGGREGATOR_URL ?? process.env.NEXT_PUBLIC_WALRUS_AGGREGATOR ?? "").replace(/\/+$/, "");
  if (!aggregator) throw new Error("WALRUS_AGGREGATOR_URL is not set");
  const gql = SUI_GRAPHQL[network];
  let aggregatorStatus: number | "error" = "error";
  let served = false;
  try {
    const response = await fetch(`${aggregator}/v1/blobs/${fragment.originalBlobId}`, { method: "HEAD", cache: "no-store" });
    aggregatorStatus = response.status;
    served = response.ok;
  } catch {
    aggregatorStatus = "error";
  }
  const obj = await getBlobObject(gql, fragment.originalObjectId).catch(() => undefined);
  const epoch = obj?.walrusPackage ? await getWalrusEpoch(gql, obj.walrusPackage).catch(() => undefined) : undefined;
  const status = deriveStatus({
    aggregatorServes: served,
    objectExists: obj?.exists,
    certified: obj?.exists ? obj.certifiedEpoch !== undefined : undefined,
    endEpoch: obj?.endEpoch,
    currentEpoch: epoch,
    restorations: 0,
  });
  return {
    id: fragment.id,
    slug: fragment.slug,
    mortal: fragment.mortal,
    blobId: fragment.originalBlobId,
    objectId: fragment.originalObjectId,
    aggregatorStatus,
    objectExists: obj?.exists === true,
    endEpoch: obj?.endEpoch,
    currentEpoch: epoch,
    status,
  };
}
