// Live Arc check: deploys a THROWAWAY KintsugiRescue, registers a dummy fragment,
// funds it from patronA and releases through src/arc.ts. Does not touch the real deployment.
import "dotenv/config";
import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createPublicClient, createWalletClient, http, erc20Abi, keccak256, toHex, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { arcTestnet, kintsugiRescueAbi, formatUsdc } from "@kintsugi/shared";

config({ path: resolve(import.meta.dirname, "../../.env") });
const env = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`${k} missing`);
  return v as Hex;
};
const rpc = process.env.ARC_TESTNET_RPC;
const pub = createPublicClient({ chain: arcTestnet, transport: http(rpc) });
const wallet = (k: string) => { const a = privateKeyToAccount(env(k)); return { a, w: createWalletClient({ account: a, chain: arcTestnet, transport: http(rpc) }) }; };
const usdc = env("USDC_ADDRESS");
const bal = (who: Hex) => pub.readContract({ address: usdc, abi: erc20Abi, functionName: "balanceOf", args: [who] });
const wait = async (h: Hex, label: string) => {
  const r = await pub.waitForTransactionReceipt({ hash: h });
  console.log(`${label}: ${r.status} gasUsed=${r.gasUsed} effGasPrice=${r.effectiveGasPrice} tx=${h}`);
  if (r.status !== "success") throw new Error(`${label} reverted`);
  return r;
};

const artifact = JSON.parse(readFileSync(resolve(import.meta.dirname, "../../contracts/out/KintsugiRescue.sol/KintsugiRescue.json"), "utf8"));
const deployer = wallet("DEPLOYER_PRIVATE_KEY");
const patron = wallet("PATRON_A_PRIVATE_KEY");
const rescuerAcct = privateKeyToAccount(env("RESCUER_PRIVATE_KEY"));
const verifierAddr = privateKeyToAccount(env("VERIFIER_PRIVATE_KEY")).address;

const dep = await wait(await deployer.w.deployContract({ abi: kintsugiRescueAbi, bytecode: artifact.bytecode.object, args: [usdc, verifierAddr] }), "deploy");
const rescue = dep.contractAddress!;
console.log("throwaway rescue:", rescue);
process.env.RESCUE_CONTRACT_ADDRESS = rescue; // arc.ts reads this

const FRAG = 99n;
const fakeBlob = keccak256(toHex("kintsugi-live-test"));
await wait(await deployer.w.writeContract({ address: rescue, abi: kintsugiRescueAbi, functionName: "registerFragment", args: [FRAG, fakeBlob] }), "register");

const amount = 500_000n; // 0.5 USDC (6 decimals)
await wait(await patron.w.writeContract({ address: usdc, abi: erc20Abi, functionName: "approve", args: [rescue, amount] }), "approve");
await wait(await patron.w.writeContract({ address: rescue, abi: kintsugiRescueAbi, functionName: "fund", args: [FRAG, amount] }), "fund");
const arc = await import("../src/arc");
console.log("pool after fund:", formatUsdc((await arc.poolOf(99)).pool), "patrons:", (await arc.poolOf(99)).patrons);

const before = await bal(rescuerAcct.address);
const rel = await arc.release({ fragmentId: 99, rescuer: rescuerAcct.address, blobIdHex: fakeBlob, morseRevision: 1, suiObjectIdHex: keccak256(toHex("fake-sui-object")) });
const after = await bal(rescuerAcct.address);
console.log("release tx:", rel.txHash, "paid:", formatUsdc(rel.amount), "rescuer delta:", formatUsdc(after - before));
const mended = await arc.getMended(99, dep.blockNumber);
const funded = await arc.getFunded(99, dep.blockNumber);
console.log("Mended events:", mended.length, mended[0] && { cycle: mended[0].cycle, amount: formatUsdc(mended[0].amount!), patrons: mended[0].patrons });
console.log("Funded events:", funded.length);
const pool = await arc.poolOf(99);
if (after - before !== amount || pool.pool !== 0n || mended.length !== 1 || funded.length !== 1) throw new Error("LIVE TEST FAILED");
console.log("LIVE TEST OK");
