// Browser-safe verification data layer: returns a VerificationReport for a fragment.
// The UI (web X8) must only render this output.
import { createPublicClient, http, parseAbiItem, type Hex } from "viem";
import { blobIdFromU256, blobIdToBytes32, suiObjectIdToBytes32 } from "../blobId";
import type { Fragment } from "../manifest";
import { arcAddressUrl, arcTxUrl, chainFor, formatUsdc, suiObjectUrl, type KintsugiNetwork } from "../networks";
import type { VerificationCheck, VerificationReport } from "../types";
import { findLatestLog, getLogsChunked } from "./logs";
import { getBlobObject, getWalrusEpoch, SUI_GRAPHQL, type SuiBlobObject } from "./sui";
export * from "./sui";
export { suiMorseReader } from "./morse-sui";
export { findLatestLog, getLogsChunked, withRetry } from "./logs";
export * from "./state";

/** Read-only Morse access. Implemented by the restorer proxy (`/morse/entry/:id`); SDK-based readers can plug in too. */
export interface MorseEntryView {
  revisions: { index: number; blobObjectId?: string; author?: string }[];
}
export type MorseReader = (entryId: string | number) => Promise<MorseEntryView>;

/** Thrown by a MorseReader when its source cannot be reached: the report says "not available", not "failed". */
export class MorseUnavailable extends Error {}

export function restorerMorseReader(restorerUrl: string): MorseReader {
  return async (entryId) => {
    let r: Response;
    try {
      r = await fetch(`${restorerUrl.replace(/\/+$/, "")}/morse/entry/${entryId}`);
    } catch (e: any) {
      throw new MorseUnavailable(`restorer not reachable (${String(e?.message ?? e).slice(0, 60)})`);
    }
    if (r.status >= 500 || r.status === 429) throw new MorseUnavailable(`morse proxy ${r.status}`);
    if (!r.ok) throw new Error(`morse proxy ${r.status}`);
    return (await r.json()) as MorseEntryView;
  };
}

/**
 * The restorer proxy only when it can work from this page: undefined without a URL, or when the URL is a
 * loopback address and the page is not (a public deployment cannot reach the operator's localhost).
 */
export function morseReaderFor(restorerUrl?: string, pageHost?: string): MorseReader | undefined {
  if (!restorerUrl) return undefined;
  const loop = (h: string) => /^(localhost|127\.|\[::1\]|0\.0\.0\.0)/.test(h);
  try {
    const host = new URL(restorerUrl).hostname;
    if (loop(host) && pageHost !== undefined && !loop(pageHost)) return undefined;
  } catch {
    return undefined;
  }
  return restorerMorseReader(restorerUrl);
}

export interface VerifyContext {
  /** Arc network of the rescue contract (events, explorer links). */
  network: KintsugiNetwork;
  /** Walrus/Sui/Morse network of the shards. Defaults to `network`. Sat 12/12 demo: mainnet storage, testnet Arc. */
  storageNetwork?: KintsugiNetwork;
  fragment: Fragment;
  rescueAddress: Hex;
  /** Block where the rescue contract was deployed (config/deployments.*.json blockNumber). Log reads start here. */
  fromBlock: bigint;
  aggregatorUrl: string;
  arcRpc?: string;
  suiGraphql?: string;
  /** Omit when no Morse source is reachable: the Morse layer then reports "not available". */
  morse?: MorseReader;
  /** Shown with unavailable Morse checks so the reader can check the publication directly. */
  morsePublicationId?: string;
  signal?: AbortSignal;
}

const mendedEvent = parseAbiItem(
  "event Mended(uint256 indexed fragmentId, uint256 indexed cycle, address indexed rescuer, uint256 amount, bytes32 blobId, uint64 morseRevision, bytes32 suiObjectId, uint256 patrons)",
);
const fundedEvent = parseAbiItem("event Funded(uint256 indexed fragmentId, address indexed patron, uint256 amount, uint256 newPool)");

const ok = (label: string, good: boolean, detail?: string, href?: string): VerificationCheck => ({ label, ok: good, status: good ? "ok" : "fail", detail, href });
const na = (label: string, detail?: string, href?: string): VerificationCheck => ({ label, ok: false, status: "unavailable", detail, href });
const safe = async <T,>(f: () => Promise<T>): Promise<{ v?: T; err?: string; e?: unknown }> => {
  try {
    return { v: await f() };
  } catch (e: any) {
    return { err: String(e?.message ?? e).slice(0, 160), e };
  }
};
const sameObj = (a?: string, b?: string) => !!a && !!b && suiObjectIdToBytes32(a) === suiObjectIdToBytes32(b);

export async function verifyFragment(ctx: VerifyContext): Promise<VerificationReport> {
  const { fragment: f, network } = ctx;
  const storage = ctx.storageNetwork ?? network;
  const gqlUrl = ctx.suiGraphql ?? SUI_GRAPHQL[storage];
  const chain = chainFor(network);
  const pub = createPublicClient({ chain, transport: http(ctx.arcRpc) });
  const fromBlock = ctx.fromBlock;

  // ---- Arc: newest Mended (scanned back from the tip) and the Funded history, both with retries.
  // A read failure is reported as unavailable, never as "not restored".
  const mendedR = await safe(() => findLatestLog(pub as any, { address: ctx.rescueAddress, event: mendedEvent, args: { fragmentId: BigInt(f.id) }, fromBlock }));
  const fundedR = await safe(() => getLogsChunked(pub as any, { address: ctx.rescueAddress, event: fundedEvent, args: { fragmentId: BigInt(f.id) }, fromBlock }));
  const mended = mendedR.v;
  const originalHex = blobIdToBytes32(f.originalBlobId);

  const arc: VerificationCheck[] = [];
  if (mendedR.err) arc.push(na("Mended event", `Arc RPC unavailable: ${mendedR.err}`, arcAddressUrl(network, ctx.rescueAddress)));
  else if (!mended) arc.push(ok("Mended event found", false, "this shard has not been restored yet"));
  else {
    const a = mended.args;
    arc.push(ok("Mended event found", true, `cycle ${a.cycle}`, arcTxUrl(network, mended.transactionHash)));
    arc.push(ok("Event blobId equals the original blobId", a.blobId?.toLowerCase() === originalHex.toLowerCase(), a.blobId));
    arc.push(ok("Payout", (a.amount ?? 0n) > 0n, `${formatUsdc(a.amount ?? 0n)} USDC to ${a.rescuer} from ${a.patrons} patron(s)`, a.rescuer ? arcAddressUrl(network, a.rescuer) : undefined));
  }
  if (fundedR.v) arc.push(ok("Pledges recorded", fundedR.v.length > 0, `${fundedR.v.length} Funded event(s)`, arcAddressUrl(network, ctx.rescueAddress)));
  else arc.push(na("Pledges recorded", `Arc RPC unavailable: ${fundedR.err}`, arcAddressUrl(network, ctx.rescueAddress)));

  // ---- Walrus
  const walrus: VerificationCheck[] = [];
  const served = await safe(async () => (await fetch(`${ctx.aggregatorUrl.replace(/\/+$/, "")}/v1/blobs/${f.originalBlobId}`, { method: "HEAD", signal: ctx.signal })).status === 200);
  walrus.push(ok("Aggregator serves the original blob ID", served.v === true, served.err, `${ctx.aggregatorUrl.replace(/\/+$/, "")}/v1/blobs/${f.originalBlobId}`));

  const restoredId = mended?.args.suiObjectId as string | undefined;
  const oldObj = await safe(() => getBlobObject(gqlUrl, f.originalObjectId, ctx.signal));
  const newObj = restoredId ? await safe(() => getBlobObject(gqlUrl, restoredId, ctx.signal)) : undefined;
  const cur: SuiBlobObject | undefined = newObj?.v ?? oldObj.v;
  let epoch: number | undefined;
  if (cur?.walrusPackage) epoch = (await safe(() => getWalrusEpoch(gqlUrl, cur.walrusPackage!, ctx.signal))).v;

  // Before a restoration the original object must exist. After one, its deletion is the break that was
  // repaired: correct as long as the Mended event names a different, existing object.
  const origUrl = suiObjectUrl(storage, f.originalObjectId);
  if (!oldObj.v) walrus.push(na("Original Blob object", `Sui unavailable: ${oldObj.err}`, origUrl));
  else if (oldObj.v.exists) walrus.push(ok("Original Blob object", true, "still exists", origUrl));
  else if (restoredId && !sameObj(restoredId, f.originalObjectId) && newObj?.v?.exists)
    walrus.push(ok("Original Blob object", true, `deleted (the break); replaced by ${restoredId.slice(0, 10)}…`, origUrl));
  else if (mendedR.err) walrus.push(na("Original Blob object", "deleted on Sui; Arc unavailable to find its replacement", origUrl));
  else walrus.push(ok("Original Blob object", false, "deleted or expired on Sui", origUrl));
  if (newObj) {
    const o = newObj.v;
    if (!o || newObj.err) walrus.push(na("Restored Blob object", `Sui unavailable: ${newObj.err}`));
    else {
      walrus.push(ok("Restored Blob object exists", o.exists, undefined, suiObjectUrl(storage, o.objectId)));
      const sameBlob = o.blobIdU256 !== undefined && blobIdFromU256(o.blobIdU256) === f.originalBlobId;
      walrus.push(ok("Restored blob ID equals the original blob ID", sameBlob, o.blobIdU256 ? blobIdFromU256(o.blobIdU256) : undefined));
      walrus.push(ok("New Sui object ID (same content, new storage)", !sameObj(o.objectId, f.originalObjectId), `${f.originalObjectId.slice(0, 10)}… → ${o.objectId.slice(0, 10)}…`));
      walrus.push(ok("Certified", o.certifiedEpoch !== undefined, o.certifiedEpoch !== undefined ? `epoch ${o.certifiedEpoch}` : undefined));
      const live = o.endEpoch !== undefined && (epoch === undefined || o.endEpoch > epoch);
      walrus.push(ok("Storage not expired", live, `ends at epoch ${o.endEpoch}${epoch !== undefined ? ` (current ${epoch})` : ""}`));
    }
  }

  // ---- Morse
  const morse: VerificationCheck[] = [];
  const pubHint = ctx.morsePublicationId
    ? `check Morse publication ${ctx.morsePublicationId}, entry ${f.entryId}, directly`
    : `check Morse entry ${f.entryId} directly`;
  const e = ctx.morse ? await safe(() => ctx.morse!(f.entryId)) : undefined;
  if (!e) morse.push(na("Morse entry", `not available: no Morse reader on this deployment; ${pubHint}`));
  else if (!e.v && e.e instanceof MorseUnavailable) morse.push(na("Morse entry", `not available: ${e.err}; ${pubHint}`));
  else if (!e.v) morse.push(ok("Morse entry readable", false, e.err));
  else {
    const revs = e.v.revisions;
    morse.push(ok("Entry revisions", revs.length > 0, `${revs.length} revision(s)`));
    morse.push(ok("Revision 0 is the original blob", sameObj(revs[0]?.blobObjectId, f.originalObjectId), revs[0]?.blobObjectId));
    if (mended) {
      const idx = Number(mended.args.morseRevision);
      const r = revs.find((x) => x.index === idx) ?? revs[idx];
      morse.push(ok("Revision named in the Mended event exists", !!r && idx > 0, `revision #${idx}`));
      morse.push(ok("Revision points at the restored Blob object", !!r && sameObj(r.blobObjectId, restoredId), r?.blobObjectId));
      if (r?.author) morse.push(ok("Revision author", true, r.author));
    }
  }

  // Morse may be unavailable (no public restorer) without failing the report; anything else must pass.
  const counted = [...walrus, ...morse.filter((c) => c.status !== "unavailable"), ...arc];
  return { fragmentId: f.id, walrus, morse, arc, allOk: counted.length > 0 && counted.every((c) => c.ok) };
}
