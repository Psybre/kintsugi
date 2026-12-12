import { createPublicClient, createWalletClient, http, parseAbiItem, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { arcTestnet, arcMainnet, kintsugiRescueAbi, findLatestLog, getLogsChunked, type KintsugiNetwork } from "@kintsugi/shared";
import { loadDeployment } from "@kintsugi/shared/node";

import { arcNetwork, assertArcAllowed } from "./net";

const net = (): KintsugiNetwork => arcNetwork();
const chain = () => (net() === "mainnet" ? arcMainnet : arcTestnet);
const rpc = () => (net() === "mainnet" ? process.env.ARC_MAINNET_RPC : process.env.ARC_TESTNET_RPC) || undefined;
const rescueAddr = () => {
  // RESCUE_CONTRACT_ADDRESS_<NET> wins; the un-suffixed RESCUE_CONTRACT_ADDRESS in .env is the testnet contract,
  // so it only counts on testnet. Otherwise use config/deployments.<ARC_NETWORK>.json.
  const a =
    process.env[`RESCUE_CONTRACT_ADDRESS_${net().toUpperCase()}`] ||
    (net() === "testnet" ? process.env.RESCUE_CONTRACT_ADDRESS : undefined) ||
    (() => { try { return loadDeployment(net()).rescue; } catch { return undefined; } })();
  if (!a) throw new Error(`RESCUE_CONTRACT_ADDRESS not set and no config/deployments.${net()}.json`);
  return a as Hex;
};

export const publicClient = () => createPublicClient({ chain: chain(), transport: http(rpc()) });

export interface ReleaseArgs {
  fragmentId: number;
  rescuer: Hex;
  blobIdHex: Hex;
  morseRevision: number;
  suiObjectIdHex: Hex;
}

/** Calls release() with the verifier key and waits for the receipt. Throws if the tx reverts. */
export async function release(a: ReleaseArgs): Promise<{ txHash: Hex; amount: bigint }> {
  assertArcAllowed();
  const pk = process.env.VERIFIER_PRIVATE_KEY as Hex | undefined;
  if (!pk) throw new Error("VERIFIER_PRIVATE_KEY not set");
  const account = privateKeyToAccount(pk);
  const pc = publicClient();
  const wc = createWalletClient({ account, chain: chain(), transport: http(rpc()) });
  const amount = (await pc.readContract({ address: rescueAddr(), abi: kintsugiRescueAbi, functionName: "pool", args: [BigInt(a.fragmentId)] })) as bigint;
  const { request } = await pc.simulateContract({
    account,
    address: rescueAddr(),
    abi: kintsugiRescueAbi,
    functionName: "release",
    args: [BigInt(a.fragmentId), a.rescuer, a.blobIdHex, BigInt(a.morseRevision), a.suiObjectIdHex],
  });
  const txHash = await wc.writeContract(request);
  const rc = await pc.waitForTransactionReceipt({ hash: txHash });
  if (rc.status !== "success") throw new Error(`release tx reverted: ${txHash}`);
  return { txHash, amount };
}

export async function poolOf(fragmentId: number): Promise<{ pool: bigint; patrons: bigint; restorations: bigint }> {
  const pc = publicClient();
  const c = { address: rescueAddr(), abi: kintsugiRescueAbi } as const;
  const id = [BigInt(fragmentId)] as const;
  const [pool, patrons, restorations] = await Promise.all([
    pc.readContract({ ...c, functionName: "pool", args: id }),
    pc.readContract({ ...c, functionName: "patronCount", args: id }),
    pc.readContract({ ...c, functionName: "restorations", args: id }),
  ]);
  return { pool: pool as bigint, patrons: patrons as bigint, restorations: restorations as bigint };
}

const mendedEvent = parseAbiItem(
  "event Mended(uint256 indexed fragmentId, uint256 indexed cycle, address indexed rescuer, uint256 amount, bytes32 blobId, uint64 morseRevision, bytes32 suiObjectId, uint256 patrons)",
);
const fundedEvent = parseAbiItem(
  "event Funded(uint256 indexed fragmentId, address indexed patron, uint256 amount, uint256 newPool)",
);

/** Deployment block of the rescue contract (public RPC limits getLogs ranges, so never start at 0). */
const deployBlock = (): bigint => {
  if (process.env.RESCUE_DEPLOY_BLOCK) return BigInt(process.env.RESCUE_DEPLOY_BLOCK);
  return BigInt(loadDeployment(net()).blockNumber);
};

export async function getMended(fragmentId: number, fromBlock = deployBlock()) {
  const logs = await getLogsChunked(publicClient() as any, { address: rescueAddr(), event: mendedEvent, args: { fragmentId: BigInt(fragmentId) }, fromBlock });
  return logs.map((l: any) => ({ ...l.args, txHash: l.transactionHash, blockNumber: l.blockNumber }));
}

/** Newest Mended of a fragment, scanned back from the chain tip. Throws if Arc cannot be read (never "none" on error). */
export async function latestMended(fragmentId: number, fromBlock = deployBlock()) {
  const l = await findLatestLog(publicClient() as any, { address: rescueAddr(), event: mendedEvent, args: { fragmentId: BigInt(fragmentId) }, fromBlock });
  return l ? { suiObjectId: l.args.suiObjectId as Hex, morseRevision: l.args.morseRevision as bigint, txHash: l.transactionHash as Hex } : undefined;
}

export async function getFunded(fragmentId: number, fromBlock = deployBlock()) {
  const logs = await getLogsChunked(publicClient() as any, { address: rescueAddr(), event: fundedEvent, args: { fragmentId: BigInt(fragmentId) }, fromBlock });
  return logs.map((l: any) => ({ ...l.args, txHash: l.transactionHash, blockNumber: l.blockNumber }));
}
