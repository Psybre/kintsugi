/**
 * Fund the Sui/Walrus testnet wallet and, when the deployer holds USDC,
 * spread ERC-20 USDC plus native gas to the other Arc wallets.
 *
 * Prints public balances only.
 * Run: node --experimental-strip-types scripts/fund.ts
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function loadEnv(): Record<string, string> {
  const env: Record<string, string> = {};
  for (const line of readFileSync(resolve(root, ".env"), "utf8").split(/\n/)) {
    if (!line || line.startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i < 1) continue;
    env[line.slice(0, i)] = line.slice(i + 1).trim();
  }
  return env;
}

function run(cmd: string, args: string[], env?: NodeJS.ProcessEnv): string {
  try {
    return execFileSync(cmd, args, {
      encoding: "utf8",
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
      env: env ?? process.env,
    });
  } catch (error) {
    const stderr = String((error as { stderr?: string }).stderr ?? "");
    const safe = stderr.replace(/suiprivkey\S+|0x[0-9a-fA-F]{64}/g, "[redacted]").slice(0, 400);
    throw new Error(`${cmd} ${args[0] ?? ""} failed: ${safe}`);
  }
}

function suiAddress(): string {
  const file = JSON.parse(readFileSync(resolve(root, "config", "addresses.testnet.json"), "utf8")) as {
    suiAddress: string;
  };
  return file.suiAddress;
}

function hasSuiCoin(): boolean {
  const raw = run("sui", ["client", "gas", "--json"]);
  return /0x[0-9a-fA-F]{64}/.test(raw);
}

function splitSuiCoin(address: string): void {
  run("sui", [
    "client",
    "ptb",
    "--split-coins",
    "gas",
    "[600000000]",
    "--assign",
    "coin",
    "--transfer-objects",
    "[coin]",
    `@${address}`,
    "--gas-budget",
    "20000000",
  ]);
}

function arcBalances(env: Record<string, string>, addresses: Record<string, string>): void {
  const rpc = env.ARC_TESTNET_RPC;
  const usdc = env.USDC_ADDRESS;
  for (const name of ["deployer", "verifier", "patronA", "patronB", "rescuer"] as const) {
    const addr = addresses[name];
    const native = run("cast", ["balance", addr, "--rpc-url", rpc]).trim();
    const erc20 = run("cast", [
      "call",
      usdc,
      "balanceOf(address)(uint256)",
      addr,
      "--rpc-url",
      rpc,
    ]).trim();
    console.log(`${name} native=${native} usdc=${erc20}`);
  }
}

function distribute(env: Record<string, string>, addresses: Record<string, string>): void {
  const rpc = env.ARC_TESTNET_RPC;
  const usdc = env.USDC_ADDRESS;
  const pk = env.DEPLOYER_PRIVATE_KEY;
  const five = "5000000"; // 5 USDC, 6 decimals
  for (const name of ["verifier", "patronA", "patronB", "rescuer"] as const) {
    run("cast", [
      "send",
      usdc,
      "transfer(address,uint256)",
      addresses[name],
      five,
      "--private-key",
      pk,
      "--rpc-url",
      rpc,
    ]);
    run("cast", [
      "send",
      addresses[name],
      "--value",
      "0.05ether",
      "--private-key",
      pk,
      "--rpc-url",
      rpc,
    ]);
    console.log(`sent 5 USDC and gas to ${name}`);
  }
}

function main(): void {
  const env = loadEnv();
  const addresses = JSON.parse(readFileSync(resolve(root, "config", "addresses.testnet.json"), "utf8")) as Record<string, string>;
  const sui = suiAddress();
  run("sui", ["client", "switch", "--address", sui]);
  try {
    run("sui", ["client", "faucet", "--address", sui]);
    console.log("sui faucet requested");
  } catch (error) {
    console.log(`sui faucet skipped: ${(error as Error).message.split("\n")[0]}`);
  }
  if (!hasSuiCoin()) splitSuiCoin(sui);
  const balance = run("sui", ["client", "balance"]);
  if (!/WAL/.test(balance)) {
    run("walrus", ["get-wal", "--amount", "200000000"]);
    console.log("exchanged 0.200 SUI for WAL");
  }
  console.log(run("sui", ["client", "balance"]).trim());
  const deployerUsdc = run("cast", [
    "call",
    env.USDC_ADDRESS,
    "balanceOf(address)(uint256)",
    addresses.deployer,
    "--rpc-url",
    env.ARC_TESTNET_RPC,
  ]).trim();
  if (deployerUsdc === "0") {
    console.log(`arc deployer ${addresses.deployer} has 0 USDC; Circle faucet still required`);
  } else {
    distribute(env, addresses);
  }
  arcBalances(env, addresses);
}

main();
