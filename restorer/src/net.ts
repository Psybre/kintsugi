// Network selection, split by layer.
//   STORAGE_NETWORK: Walrus + Morse + Sui + the fragments manifest (config/fragments.<net>.json)
//   ARC_NETWORK:     the rescue contract, release() and its events (config/deployments.<net>.json)
// Both default to KINTSUGI_NETWORK, then testnet. Example (Sat 12/12): STORAGE_NETWORK=mainnet ARC_NETWORK=testnet.
import { WALRUS_AGGREGATOR, type KintsugiNetwork } from "@kintsugi/shared";

const pick = (v: string | undefined): KintsugiNetwork | undefined =>
  v === "mainnet" || v === "testnet" ? v : undefined;

export const storageNetwork = (): KintsugiNetwork =>
  pick(process.env.STORAGE_NETWORK) ?? pick(process.env.KINTSUGI_NETWORK) ?? "testnet";

export const arcNetwork = (): KintsugiNetwork =>
  pick(process.env.ARC_NETWORK) ?? pick(process.env.KINTSUGI_NETWORK) ?? "testnet";

/** Arc mainnet moves real USDC: it needs an explicit, separate approval flag on top of ARC_NETWORK=mainnet. */
export function assertArcAllowed(): void {
  if (arcNetwork() === "mainnet" && process.env.ARC_MAINNET_APPROVED !== "yes")
    throw new Error("Arc mainnet is not approved (set ARC_MAINNET_APPROVED=yes only after Esteban's OK)");
}

/**
 * Walrus aggregator for the storage network. WALRUS_AGGREGATOR_URL_<NET> wins; the legacy un-suffixed
 * WALRUS_AGGREGATOR_URL in .env points at testnet, so it is only honoured when storage is testnet.
 */
export function aggregatorUrl(): string {
  const net = storageNetwork();
  const a =
    process.env[`WALRUS_AGGREGATOR_URL_${net.toUpperCase()}`] ??
    (net === "testnet" ? process.env.WALRUS_AGGREGATOR_URL : undefined) ??
    WALRUS_AGGREGATOR[net];
  return a.replace(/\/+$/, "");
}

/**
 * Morse CLI global flags. The storage network is passed explicitly with --network, because .env's
 * MORSE_NETWORK (testnet) would otherwise override the profile. Profile defaults to the network name
 * (profiles `testnet` and `mainnet` exist); the profile's active publication/collection are used unless
 * MORSE_PUBLICATION_<NET> / MORSE_COLLECTION_<NET> are set.
 */
export function morseGlobalArgs(): string[] {
  const net = storageNetwork();
  return ["--json", "--profile", process.env[`MORSE_PROFILE_${net.toUpperCase()}`] ?? net, "--network", net];
}

export function morseTargetArgs(): string[] {
  const net = storageNetwork().toUpperCase();
  const p = process.env[`MORSE_PUBLICATION_${net}`];
  const c = process.env[`MORSE_COLLECTION_${net}`];
  return [...(p ? ["-P", p] : []), ...(c ? ["-C", c] : [])];
}

/**
 * Complete child env for morse. The CLI reads MORSE_NETWORK / MORSE_PUBLICATION / MORSE_COLLECTION / MORSE_PROFILE
 * from the environment, and .env holds stale testnet (or empty) values that would override the profile, so every
 * inherited MORSE_* except the key is dropped and only the storage network's values are set.
 */
export function morseEnv(): Record<string, string> {
  const net = storageNetwork();
  const N = net.toUpperCase();
  const keep = new Set(["MORSE_PRIVATE_KEY", "MORSE_KEYSTORE_PASSWORD"]);
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) if (v !== undefined && (!k.startsWith("MORSE_") || keep.has(k))) out[k] = v;
  out.MORSE_NETWORK = net;
  out.MORSE_PROFILE = process.env[`MORSE_PROFILE_${N}`] ?? net;
  const p = process.env[`MORSE_PUBLICATION_${N}`];
  const c = process.env[`MORSE_COLLECTION_${N}`];
  if (p) out.MORSE_PUBLICATION = p;
  if (c) out.MORSE_COLLECTION = c;
  return out;
}

/** Walrus CLI global flags: explicit config file and context for the storage network. */
export const walrusGlobalArgs = (): string[] => [
  ...(process.env.WALRUS_CONFIG ? ["--config", process.env.WALRUS_CONFIG] : []),
  "--context",
  process.env[`WALRUS_CONTEXT_${storageNetwork().toUpperCase()}`] ?? storageNetwork(),
];
