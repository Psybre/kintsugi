import { defineChain } from "viem";

/** Arc testnet. Native currency is USDC with 18 decimals; the ERC-20 USDC interface uses 6. */
export const arcTestnet = defineChain({
  id: 5042002,
  name: "Arc Testnet",
  nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 18 },
  rpcUrls: {
    default: { http: [process.env.ARC_TESTNET_RPC ?? process.env.NEXT_PUBLIC_ARC_RPC ?? "https://rpc.testnet.arc.io"] },
  },
  blockExplorers: { default: { name: "Arcscan", url: "https://testnet.arcscan.app" } },
  testnet: true,
});

/** Arc mainnet (id 5042). Public RPC per docs.arc.io (load-balanced; may return -32014 near head, retry). */
export const arcMainnet = defineChain({
  id: 5042,
  name: "Arc",
  nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 18 },
  rpcUrls: { default: { http: [process.env.ARC_MAINNET_RPC ?? process.env.NEXT_PUBLIC_ARC_MAINNET_RPC ?? "https://rpc.mainnet.arc.io"] } },
  blockExplorers: { default: { name: "Arc Explorer", url: "https://explorer.arc.io" } },
});

export const USDC_DECIMALS = 6;

/** Per-network public endpoints (docs.wal.app network reference). Env vars override. */
export const WALRUS_AGGREGATOR: Record<KintsugiNetwork, string> = {
  testnet: "https://aggregator.walrus-testnet.walrus.space",
  mainnet: "https://aggregator.walrus-mainnet.walrus.space",
};
export const DEFAULT_USDC_ADDRESS = "0x3600000000000000000000000000000000000000" as const;

export type KintsugiNetwork = "testnet" | "mainnet";
export const chainFor = (n: KintsugiNetwork) => (n === "mainnet" ? arcMainnet : arcTestnet);

export const arcTxUrl = (n: KintsugiNetwork, hash: string) =>
  `${chainFor(n).blockExplorers.default.url}/tx/${hash}`;
export const arcAddressUrl = (n: KintsugiNetwork, addr: string) =>
  `${chainFor(n).blockExplorers.default.url}/address/${addr}`;
export const suiObjectUrl = (n: KintsugiNetwork, id: string) =>
  `https://suiscan.xyz/${n}/object/${id}`;

/** Format 6-decimal USDC base units, e.g. 2500000n -> "2.5". */
export function formatUsdc(units: bigint): string {
  const whole = units / 1_000_000n;
  const frac = (units % 1_000_000n).toString().padStart(6, "0").replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : `${whole}`;
}

/** Parse "1.5" -> 1500000n. Throws on more than 6 decimals. */
export function parseUsdc(s: string): bigint {
  const m = /^(\d+)(?:\.(\d{1,6}))?$/.exec(s.trim());
  if (!m) throw new Error(`invalid USDC amount: ${s}`);
  return BigInt(m[1]!) * 1_000_000n + BigInt((m[2] ?? "").padEnd(6, "0"));
}
