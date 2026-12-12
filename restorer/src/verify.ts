import type { Hex, Fragment, RestoreError, RestoreResult, RestoreStep } from "@kintsugi/shared";
import { storageNetwork } from "./net";
import { blobIdFromU256, blobIdToBytes32, suiObjectIdToBytes32, arcTxUrl } from "@kintsugi/shared";

/** Storage epochs for the restored blob: RESTORE_EPOCHS, else 2 on mainnet (2-week epochs, real WAL) and 5 on testnet. */
const defaultEpochs = () =>
  Number(process.env.RESTORE_EPOCHS) || (storageNetwork() === "mainnet" ? 2 : 5);

/** Sui Blob object as read from chain (shared/src/verify/sui.ts getBlobObject). */
export interface BlobObjectView {
  exists: boolean;
  blobIdU256?: string;
  certifiedEpoch?: number;
  endEpoch?: number;
}

/** Newest Mended event of a fragment. */
export interface MendedView {
  suiObjectId: Hex;
  morseRevision: bigint;
  txHash: Hex;
}

export interface PendingPayout {
  rescuer: string;
  revisionIndex: number;
  objectId: string;
  author?: string;
  endEpoch?: number;
  certifiedEpoch?: number;
  sha: string;
}

/** Where a published-but-unpaid restoration is remembered (binds the payout to the rescuer who did the work). */
export interface PendingStore {
  get(id: number): PendingPayout | undefined;
  set(id: number, p: PendingPayout): void;
  delete(id: number): void;
}

/** Adapter surface the pipeline needs; real impls are walrus.ts / morse.ts / arc.ts (see deps.ts). */
export interface Deps {
  computeBlobId(file: string): Promise<string>;
  headAggregator(blobId: string): Promise<boolean>;
  /** `walrus blob-status`. Its endEpoch is usually absent (walrus 1.62); never required. */
  blobStatus(blobId: string): Promise<{ certified: boolean; endEpoch?: number; initialCertifiedEpoch?: number }>;
  readAggregator(blobId: string): Promise<Uint8Array>;
  sha256(b: Uint8Array): string;
  publishDirect(entryId: string | number, file: string, epochs: number): Promise<{ revisionIndex: number }>;
  entryGet(entryId: string | number): Promise<{ revisions: { blobObjectId?: string; author?: string }[] }>;
  release(a: { fragmentId: number; rescuer: Hex; blobIdHex: Hex; morseRevision: number; suiObjectIdHex: Hex }): Promise<{ txHash: Hex; amount: bigint }>;
  /** Sui Blob object: certification and storage.end_epoch of the new copy. */
  blobObject?(objectId: string): Promise<BlobObjectView>;
  /** Newest Mended for the fragment, undefined if never restored. Must throw when Arc cannot be read. */
  latestMended?(fragmentId: number): Promise<MendedView | undefined>;
  /** Defaults to an in-memory store (pendingArc). */
  pending?: PendingStore;
}

/**
 * In-memory pending payouts (default store, used by tests). The real restorer persists them (deps.ts), and in any
 * case an unpaid Morse revision is found again from chain state: Morse head ≠ the object of the newest Mended.
 */
export const pendingArc = new Map<number, PendingPayout>();

export class RestoreFailure extends Error {
  constructor(public readonly body: RestoreError, public readonly httpStatus: number) {
    super(body.message);
  }
}

const fail = (code: RestoreError["code"], message: string, completed: RestoreStep[], status: number) =>
  new RestoreFailure({ ok: false, code, message, completed: [...completed] }, status);

const sameObj = (a?: string, b?: string) => {
  try {
    return !!a && !!b && suiObjectIdToBytes32(a) === suiObjectIdToBytes32(b);
  } catch {
    return false;
  }
};

export interface RestoreInput {
  fragment: Fragment;
  file: string;
  rescuer: Hex;
  network?: "testnet" | "mainnet";
  epochs?: number;
  /** Test/CLI hook: skip the "must be broken" check (never used by the HTTP server). */
  allowAlive?: boolean;
  onStep?: (s: RestoreStep) => void;
}

interface Certified {
  certifiedEpoch?: number;
  endEpoch?: number;
}

/**
 * Is `objectId` a live, certified copy of `blobId`? With a Sui reader the Blob object decides (exists, certified,
 * same blob id; end epoch from storage.end_epoch). Without one, `walrus blob-status` certification is enough:
 * its JSON has no end epoch, and a missing end epoch never fails the check.
 */
async function certification(deps: Deps, blobId: string, objectId: string): Promise<Certified | "pending" | "gone"> {
  if (deps.blobObject) {
    const o = await deps.blobObject(objectId).catch(() => undefined);
    if (o) {
      if (!o.exists) return "gone";
      if (o.blobIdU256 === undefined || blobIdFromU256(o.blobIdU256) !== blobId) return "gone";
      return o.certifiedEpoch !== undefined ? { certifiedEpoch: o.certifiedEpoch, endEpoch: o.endEpoch } : "pending";
    }
  }
  const st = await deps
    .blobStatus(blobId)
    .catch(() => ({ certified: false }) as { certified: boolean; endEpoch?: number; initialCertifiedEpoch?: number });
  return st.certified ? { certifiedEpoch: st.initialCertifiedEpoch, endEpoch: st.endEpoch } : "pending";
}

/**
 * A Morse revision published after the newest Mended (or with no Mended at all) whose Arc payout never happened:
 * the process died, the RPC failed… Found from chain state, so it survives restarts. Undefined when all is paid.
 */
async function unpaidRevision(deps: Deps, f: Fragment, done: RestoreStep[]) {
  if (!deps.latestMended) return undefined;
  const entry = await deps.entryGet(f.entryId).catch(() => undefined);
  const revs = entry?.revisions ?? [];
  const index = revs.length - 1;
  const head = revs[index];
  if (index < 1 || !head?.blobObjectId || sameObj(head.blobObjectId, f.originalObjectId)) return undefined;
  let last: MendedView | undefined;
  try {
    last = await deps.latestMended(f.id);
  } catch (e: any) {
    // Unknown payout state: never answer NOT_BROKEN or publish again on a guess.
    throw fail("ARC_FAILED", `cannot read Arc to check for an unpaid restoration; retry: ${e.message}`, done, 502);
  }
  if (last && sameObj(last.suiObjectId, head.blobObjectId)) return undefined;
  return { revisionIndex: index, objectId: head.blobObjectId, author: head.author };
}

/** PLAN.md §7.4 steps 3–8. */
export async function restore(deps: Deps, input: RestoreInput): Promise<RestoreResult> {
  const { fragment: f, file, rescuer } = input;
  const pending: PendingStore = deps.pending ?? pendingArc;
  const done: RestoreStep[] = [];
  const mark = (s: RestoreStep) => (done.push(s), input.onStep?.(s));

  const served = await deps.headAggregator(f.originalBlobId).catch(() => false);
  // Unknown is not broken: if Walrus cannot be read, refuse instead of publishing a second copy on a guess.
  let prior: { certified: boolean };
  try {
    prior = await deps.blobStatus(f.originalBlobId);
  } catch (e: any) {
    throw fail("INTERNAL", `cannot read the blob status on Walrus; retry: ${String(e?.message ?? e).slice(0, 160)}`, done, 503);
  }
  const alive = served && prior.certified;

  // 3. blob id check
  let blobId: string;
  try {
    blobId = await deps.computeBlobId(file);
  } catch (e: any) {
    throw fail("BAD_REQUEST", `could not compute blob id: ${e.message}`, done, 400);
  }
  mark("computeBlobId");
  if (blobId !== f.originalBlobId)
    throw fail("FOREIGN_SHARD", "This shard belongs to another vessel", done, 409);
  mark("blobIdMatch");

  // Idempotency: an earlier run may have published to Morse and then failed (or died) before Arc paid. Only Arc
  // is retried then. The shard looks alive in that state (the aggregator serves it), so this runs before NOT_BROKEN.
  const record = pending.get(f.id);
  const unpaid = (await unpaidRevision(deps, f, done)) ?? (!deps.latestMended ? record : undefined);
  if (unpaid) {
    const cert = await certification(deps, blobId, unpaid.objectId);
    if (cert !== "gone") {
      if (record && record.rescuer.toLowerCase() !== rescuer.toLowerCase())
        throw fail("NOT_BROKEN", `fragment ${f.id} was already restored; payout is pending for another rescuer`, done, 409);
      mark("morseRevision");
      // Published but not certified yet: wait, never publish a second copy.
      if (cert === "pending") throw fail("NOT_CERTIFIED", `Morse revision ${unpaid.revisionIndex} is not certified on Walrus yet; retry to pay`, done, 502);
      mark("certified");
      const readSha = await readback(deps, f, blobId, done);
      mark("readback");
      return finishArc(deps, input, done, pending, { blobId, revisionIndex: unpaid.revisionIndex, newObjectId: unpaid.objectId, author: unpaid.author, ...cert, readSha });
    }
    // The unpaid copy was deleted or expired: the shard is broken again, restore it from scratch below.
  } else if (record) pending.delete(f.id); // stale: the chain says it was paid

  if (alive && !input.allowAlive) throw fail("NOT_BROKEN", `fragment ${f.id} is not broken`, done, 409);

  // 4-5. Morse revision
  let revisionIndex: number;
  let newObjectId: string;
  let author: string | undefined;
  try {
    const pub = await deps.publishDirect(f.entryId, file, input.epochs ?? defaultEpochs());
    revisionIndex = pub.revisionIndex;
    const entry = await deps.entryGet(f.entryId);
    const rev = entry.revisions[revisionIndex] ?? entry.revisions[entry.revisions.length - 1];
    if (!rev?.blobObjectId) throw new Error("new revision has no blob object");
    newObjectId = rev.blobObjectId;
    author = rev.author;
  } catch (e: any) {
    throw fail("MORSE_FAILED", `Morse revision failed: ${e.message}`, done, 502);
  }
  mark("morseRevision");
  // Bind the payout to this rescuer as soon as Morse has the revision (survives NOT_CERTIFIED and restarts).
  pending.set(f.id, { rescuer, revisionIndex, objectId: newObjectId, author, sha: f.sha256 });

  // 6. certified on Walrus (Blob object when readable; an absent end epoch is not a failure)
  const cert = await certification(deps, blobId, newObjectId);
  if (cert === "gone" || cert === "pending") throw fail("NOT_CERTIFIED", "restored blob is not certified on Walrus yet; retry to pay once it is", done, 502);
  mark("certified");

  // 7. readback must hash to the original
  const readSha = await readback(deps, f, blobId, done);
  mark("readback");

  pending.set(f.id, { rescuer, revisionIndex, objectId: newObjectId, author, endEpoch: cert.endEpoch, certifiedEpoch: cert.certifiedEpoch, sha: readSha });
  return finishArc(deps, input, done, pending, { blobId, revisionIndex, newObjectId, author, ...cert, readSha });
}

async function readback(deps: Deps, f: Fragment, blobId: string, done: RestoreStep[]): Promise<string> {
  let readSha: string;
  try {
    readSha = deps.sha256(await deps.readAggregator(blobId));
  } catch (e: any) {
    throw fail("READBACK_MISMATCH", `could not read the blob back: ${e.message}`, done, 502);
  }
  if (readSha.toLowerCase() !== f.sha256.toLowerCase())
    throw fail("READBACK_MISMATCH", "bytes read back differ from the original sha256", done, 502);
  return readSha;
}

async function finishArc(
  deps: Deps,
  input: RestoreInput,
  done: RestoreStep[],
  pending: PendingStore,
  p: { blobId: string; revisionIndex: number; newObjectId: string; author?: string; endEpoch?: number; certifiedEpoch?: number; readSha: string },
): Promise<RestoreResult> {
  const { fragment: f, rescuer } = input;
  const mark = (s: RestoreStep) => (done.push(s), input.onStep?.(s));
  const { blobId, revisionIndex, newObjectId, author, readSha } = p;
  // 8. Arc payout
  let tx: { txHash: Hex; amount: bigint };
  try {
    tx = await deps.release({ fragmentId: f.id, rescuer, blobIdHex: blobIdToBytes32(blobId), morseRevision: revisionIndex, suiObjectIdHex: suiObjectIdToBytes32(newObjectId) });
  } catch (e: any) {
    throw fail("ARC_FAILED", `Arc release failed (Morse revision ${revisionIndex} is already published; retry to pay): ${e.message}`, done, 502);
  }
  mark("arcRelease");
  pending.delete(f.id);

  return {
    ok: true,
    fragmentId: f.id,
    blobId,
    blobIdHex: blobIdToBytes32(blobId),
    originalBlobId: f.originalBlobId,
    sameBlobId: true,
    morse: { entryId: f.entryId, revisionIndex, author },
    sui: { previousObjectId: f.originalObjectId, newObjectId, certifiedEpoch: p.certifiedEpoch, endEpoch: p.endEpoch },
    readbackSha256: readSha,
    arc: { txHash: tx.txHash, rescuer, amount: tx.amount.toString(), explorerUrl: arcTxUrl(input.network ?? "testnet", tx.txHash) },
    steps: done,
  };
}
