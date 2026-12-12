import { readFragmentStates, type FragmentState } from "@kintsugi/shared";

import { deployment } from "@/lib/deployment";
import { aggregatorUrl, manifest } from "@/lib/manifest-data";

export const publicStateContext = {
  network: "testnet",
  storageNetwork: manifest.network,
  rescueAddress: deployment.rescue as `0x${string}`,
  fromBlock: BigInt(deployment.blockNumber),
  aggregatorUrl,
  arcRpc: process.env.NEXT_PUBLIC_ARC_RPC,
} as const;

let cache: { expiresAt: number; states: FragmentState[] } | undefined;
let pending: Promise<FragmentState[]> | undefined;

export async function readLiveFragmentStates(force = false): Promise<FragmentState[]> {
  if (pending) return pending;
  if (!force && cache && cache.expiresAt > Date.now()) return cache.states;

  pending = readFragmentStates(manifest.fragments, publicStateContext).then((states) => {
    cache = { states, expiresAt: Date.now() + 10_000 };
    return states;
  }).finally(() => {
    pending = undefined;
  });
  return pending;
}
