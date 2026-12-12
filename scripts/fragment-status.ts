/**
 * Live shard status. BROKEN matches shared/src/verify/state.ts:
 * the aggregator does not serve the blob, or the Blob object is
 * deleted, uncertified, or expired on chain.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseManifest, type Fragment, type Manifest } from "../shared/src/manifest.ts";
import { WALRUS_AGGREGATOR, type KintsugiNetwork } from "../shared/src/networks.ts";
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

/** Walrus/Morse network. The un-suffixed KINTSUGI_NETWORK stays testnet for Arc. */
export function storageNetwork(): KintsugiNetwork {
  const raw = (process.env.STORAGE_NETWORK ?? process.env.KINTSUGI_NETWORK ?? "testnet").toLowerCase();
  return raw === "mainnet" ? "mainnet" : "testnet";
}

export function loadManifest(net = storageNetwork()): Manifest {
  const path = resolve(root, "config", `fragments.${net}.json`);
  return parseManifest(JSON.parse(readFileSync(path, "utf8")));
}

function aggregatorFor(network: KintsugiNetwork): string {
  if (network === "mainnet") {
    return (process.env.WALRUS_AGGREGATOR_URL_MAINNET ?? WALRUS_AGGREGATOR.mainnet).replace(/\/+$/, "");
  }
  return (process.env.WALRUS_AGGREGATOR_URL ?? WALRUS_AGGREGATOR.testnet).replace(/\/+$/, "");
}

/** Blob object of the entry's public head. Falls back to undefined; callers use originalObjectId. */
export function morseHeadObject(entryId: string | number, network: KintsugiNetwork): string | undefined {
  const bin = process.env.MORSE_BIN || "morse";
  try {
    const env = { ...process.env };
    for (const key of Object.keys(env)) if (key.startsWith("MORSE_")) delete env[key];
    const out = execFileSync(bin, ["--json", "--profile", network, "--network", network, "entry", "get", String(entryId)], {
      encoding: "utf8",
      env,
      shell: process.platform === "win32",
      windowsHide: true,
    });
    const start = out.indexOf("{");
    const raw = JSON.parse(start >= 0 ? out.slice(start) : out) as { publicHead?: number; revisions?: { id?: number; blobRef?: { blobObjectId?: string } }[] };
    const revs = raw.revisions ?? [];
    const rev = revs.find((item) => Number(item.id) === Number(raw.publicHead)) ?? revs[revs.length - 1];
    const id = rev?.blobRef?.blobObjectId;
    return typeof id === "string" ? id : undefined;
  } catch {
    return undefined;
  }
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

export async function shardStatus(fragment: Fragment, network: KintsugiNetwork, objectId = fragment.originalObjectId): Promise<ShardStatus> {
  const aggregator = aggregatorFor(network);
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
  const obj = await getBlobObject(gql, objectId).catch(() => undefined);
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
    objectId,
    aggregatorStatus,
    objectExists: obj?.exists === true,
    endEpoch: obj?.endEpoch,
    currentEpoch: epoch,
    status,
  };
}
