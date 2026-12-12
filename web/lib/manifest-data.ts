import { parseManifest } from "@kintsugi/shared";
import mockManifest from "@/lib/mock-fragments";

const publicManifest = process.env.NEXT_PUBLIC_FRAGMENT_MANIFEST;
export const manifest = parseManifest(publicManifest ? JSON.parse(publicManifest) : mockManifest);
export const usingMockManifest = !publicManifest;

export const aggregatorUrl = (manifest.network === "mainnet"
  ? process.env.NEXT_PUBLIC_WALRUS_AGGREGATOR_MAINNET ?? "https://aggregator.walrus-mainnet.walrus.space"
  : process.env.NEXT_PUBLIC_WALRUS_AGGREGATOR ?? "https://aggregator.walrus-testnet.walrus.space"
).replace(/\/+$/, "");

export function blobUrl(blobId: string): string {
  return `${aggregatorUrl}/v1/blobs/${blobId}`;
}
