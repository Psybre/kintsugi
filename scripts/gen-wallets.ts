/**
 * Create the testnet wallets and write secrets only to .env.
 * Public addresses go to config/addresses.testnet.json.
 *
 * Run: node --experimental-strip-types scripts/gen-wallets.ts
 */
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const envPath = resolve(root, ".env");
const addressesPath = resolve(root, "config", "addresses.testnet.json");

const ARC_TESTNET_RPC = "https://rpc.testnet.arc.io";
const SUI_RPC_URL = "https://fullnode.testnet.sui.io:443";
const WALRUS_AGGREGATOR_URL = "https://aggregator.walrus-testnet.walrus.space";
const USDC_ADDRESS = "0x3600000000000000000000000000000000000000";

type CastWallet = { address: string; private_key: string };

function run(cmd: string, args: string[]): string {
  try {
    return execFileSync(cmd, args, {
      encoding: "utf8",
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch {
    throw new Error(`${cmd} ${args.join(" ")} failed`);
  }
}

function jsonObject(raw: string): Record<string, unknown> {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end < start) throw new Error("command did not return JSON");
  return JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>;
}

function evmWallets(): CastWallet[] {
  const parsed = JSON.parse(run("cast", ["wallet", "new", "--json", "--number", "5"])) as {
    data?: CastWallet[];
  };
  const data = parsed.data;
  if (!data || data.length !== 5) throw new Error("expected 5 EVM wallets");
  for (const w of data) {
    if (!/^0x[0-9a-fA-F]{40}$/.test(w.address)) throw new Error("bad EVM address");
    if (!/^0x[0-9a-fA-F]{64}$/.test(w.private_key)) throw new Error("bad EVM key");
  }
  return data;
}

function suiWallet(): { address: string; privateKey: string } {
  const created = jsonObject(run("sui", ["client", "new-address", "ed25519", "kintsugi", "--json"]));
  const address = String(created.address ?? "");
  if (!/^0x[0-9a-fA-F]{64}$/.test(address)) throw new Error("bad Sui address");
  const exported = jsonObject(run("sui", ["keytool", "export", "--key-identity", "kintsugi", "--json"]));
  const privateKey = String(exported.exportedPrivateKey ?? "");
  if (!privateKey.startsWith("suiprivkey")) throw new Error("Sui export was not a suiprivkey");
  run("sui", ["client", "switch", "--address", "kintsugi"]);
  return { address, privateKey };
}

function envFile(input: {
  evm: CastWallet[];
  suiKey: string;
  verifier: string;
  adminToken: string;
}): string {
  const [deployer, verifierWallet, patronA, patronB, rescuer] = input.evm;
  const lines = [
    "# Arc",
    `ARC_TESTNET_RPC=${ARC_TESTNET_RPC}`,
    "ARC_CHAIN_ID=5042002",
    `USDC_ADDRESS=${USDC_ADDRESS}`,
    `DEPLOYER_PRIVATE_KEY=${deployer.private_key}`,
    `VERIFIER=${input.verifier}`,
    `VERIFIER_PRIVATE_KEY=${verifierWallet.private_key}`,
    `PATRON_A_PRIVATE_KEY=${patronA.private_key}`,
    `PATRON_B_PRIVATE_KEY=${patronB.private_key}`,
    `RESCUER_PRIVATE_KEY=${rescuer.private_key}`,
    "RESCUE_CONTRACT_ADDRESS=",
    "# Sui / Walrus / Morse",
    `MORSE_PRIVATE_KEY=${input.suiKey}`,
    "MORSE_NETWORK=testnet",
    "MORSE_PUBLICATION=",
    "MORSE_COLLECTION_SHARDS=",
    `WALRUS_AGGREGATOR_URL=${WALRUS_AGGREGATOR_URL}`,
    `SUI_RPC_URL=${SUI_RPC_URL}`,
    "# Restorer",
    "RESTORER_PORT=8787",
    `DEMO_ADMIN_TOKEN=${input.adminToken}`,
    "# Web (public, also on Vercel)",
    `NEXT_PUBLIC_ARC_RPC=${ARC_TESTNET_RPC}`,
    "NEXT_PUBLIC_ARC_CHAIN_ID=5042002",
    "NEXT_PUBLIC_RESCUE_CONTRACT=",
    `NEXT_PUBLIC_USDC_ADDRESS=${USDC_ADDRESS}`,
    `NEXT_PUBLIC_WALRUS_AGGREGATOR=${WALRUS_AGGREGATOR_URL}`,
    `NEXT_PUBLIC_SUI_RPC=${SUI_RPC_URL}`,
    "NEXT_PUBLIC_RESTORER_URL=http://localhost:8787",
    "",
  ];
  return lines.join("\n");
}

function main(): void {
  if (existsSync(envPath)) {
    throw new Error(".env already exists; refusing to rotate keys");
  }
  const evm = evmWallets();
  const sui = suiWallet();
  const adminToken = randomBytes(24).toString("hex");
  writeFileSync(envPath, envFile({ evm, suiKey: sui.privateKey, verifier: evm[1].address, adminToken }), { mode: 0o600 });
  mkdirSync(dirname(addressesPath), { recursive: true });
  const addresses = {
    network: "testnet",
    chainId: 5042002,
    deployer: evm[0].address,
    verifier: evm[1].address,
    patronA: evm[2].address,
    patronB: evm[3].address,
    rescuer: evm[4].address,
    suiAddress: sui.address,
  };
  writeFileSync(addressesPath, JSON.stringify(addresses, null, 2) + "\n");
  console.log(JSON.stringify(addresses, null, 2));
}

main();
