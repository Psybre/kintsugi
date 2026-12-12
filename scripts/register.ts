/**
 * Register the 12 seeded fragments on the already-deployed testnet contract.
 * Does not deploy. Refuses mainnet.
 *
 *   node --experimental-strip-types scripts/register.ts
 *
 * Uses contracts/script/Register.s.sol and config/fragments.testnet.json.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function loadEnv(): Record<string, string> {
  const env: Record<string, string> = {};
  for (const line of readFileSync(resolve(root, ".env"), "utf8").split(/\n/)) {
    if (!line || line.startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i > 0) env[line.slice(0, i)] = line.slice(i + 1).trim();
  }
  return env;
}

function main(): void {
  const file = loadEnv();
  if ((file.KINTSUGI_NETWORK ?? "testnet") === "mainnet") {
    console.error("refusing mainnet registration");
    process.exitCode = 1;
    return;
  }
  const manifest = resolve(root, "config", "fragments.testnet.json");
  if (!existsSync(manifest)) {
    console.error("config/fragments.testnet.json is missing; seed first");
    process.exitCode = 1;
    return;
  }
  if (!file.RESCUE_CONTRACT_ADDRESS || !file.DEPLOYER_PRIVATE_KEY || !file.ARC_TESTNET_RPC) {
    console.error("RESCUE_CONTRACT_ADDRESS, DEPLOYER_PRIVATE_KEY and ARC_TESTNET_RPC are required");
    process.exitCode = 1;
    return;
  }
  const childEnv = {
    ...process.env,
    ...file,
    KINTSUGI_NETWORK: "testnet",
  };
  const out = execFileSync(
    "forge",
    [
      "script",
      "script/Register.s.sol",
      "--rpc-url",
      file.ARC_TESTNET_RPC,
      "--broadcast",
      "--legacy",
      "--with-gas-price",
      "30000000000",
    ],
    { cwd: resolve(root, "contracts"), encoding: "utf8", env: childEnv, windowsHide: true },
  );
  const registered = [...out.matchAll(/registered (\d+)/g)].map((match) => match[1]);
  console.log(registered.length ? `registered ${registered.join(", ")}` : "no new fragments; already registered ones were skipped");
}

try {
  main();
} catch (error) {
  const stderr = String((error as { stderr?: string }).stderr ?? (error as Error).message);
  console.error(stderr.replace(/suiprivkey\S+|0x[0-9a-fA-F]{64}/g, "[redacted]").slice(0, 500));
  process.exitCode = 1;
}
