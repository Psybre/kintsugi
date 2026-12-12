import type { Hex, Fragment, RestoreError, RestoreResult, RestoreStep } from "@kintsugi/shared";
import { storageNetwork } from "./net";
import { blobIdToBytes32, suiObjectIdToBytes32, arcTxUrl } from "@kintsugi/shared";

/** Storage epochs for the restored blob: RESTORE_EPOCHS, else 2 on mainnet (2-week epochs, real WAL) and 5 on testnet. */
const defaultEpochs = () =>
  Number(process.env.RESTORE_EPOCHS) || (storageNetwork() === "mainnet" ? 2 : 5);

/** Adapter surface the pipeline needs; real impls are walrus.ts / morse.ts / arc.ts. */
export interface Deps {
  computeBlobId(file: string): Promise<string>;
  headAggregator(blobId: string): Promise<boolean>;
  blobStatus(blobId: string): Promise<{ certified: boolean; endEpoch?: number; initialCertifiedEpoch?: number }>;
  readAggregator(blobId: string): Promise<Uint8Array>;
  sha256(b: Uint8Array): string;
  publishDirect(entryId: string | number, file: string, epochs: number): Promise<{ revisionIndex: number }>;
  entryGet(entryId: string | number): Promise<{ revisions: { blobObjectId?: string; author?: string }[] }>;
  release(a: { fragmentId: number; rescuer: Hex; blobIdHex: Hex; morseRevision: number; suiObjectIdHex: Hex }): Promise<{ txHash: Hex; amount: bigint }>;
  getMended?(fragmentId: number): Promise<{ blobId?: Hex; txHash: Hex; amount?: bigint }[]>;
}

/**
 * Morse revisions published whose Arc payout has not succeeded yet. Only these may be paid
 * without the shard being BROKEN (retry-Arc-only). In memory: lost on restart.
 */
export const pendingArc = new Map<number, { rescuer: string; revisionIndex: number; objectId: string; author?: string; endEpoch: number; certifiedEpoch?: number; sha: string }>();

export class RestoreFailure extends Error {
  constructor(public readonly body: RestoreError, public readonly httpStatus: number) {
    super(body.message);
  }
}

const fail = (code: RestoreError["code"], message: string, completed: RestoreStep[], status: number) =>
  new RestoreFailure({ ok: false, code, message, completed: [...completed] }, status);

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

/** PLAN.md §7.4 steps 3–8. */
export async function restore(deps: Deps, input: RestoreInput): Promise<RestoreResult> {
  const { fragment: f, file, rescuer } = input;
  const done: RestoreStep[] = [];
  const mark = (s: RestoreStep) => (done.push(s), input.onStep?.(s));
  const originalHex = blobIdToBytes32(f.originalBlobId);

  // Idempotency: a previous run may have published to Morse and failed on Arc; then only retry Arc.
  const served = await deps.headAggregator(f.originalBlobId).catch(() => false);
  const prior = await deps.blobStatus(f.originalBlobId).catch(() => ({ certified: false } as { certified: boolean; endEpoch?: number }));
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

  const pend = pendingArc.get(f.id);
  if (pend && pend.rescuer.toLowerCase() !== rescuer.toLowerCase())
    throw fail("NOT_BROKEN", `fragment ${f.id} was already restored; payout is pending for another rescuer`, done, 409);
  if (alive && !pend && !input.allowAlive) throw fail("NOT_BROKEN", `fragment ${f.id} is not broken`, done, 409);

  // 4-5. Morse revision (skip if the entry already points at a live, certified blob with this id)
  let revisionIndex: number;
  let newObjectId: string;
  let author: string | undefined;
  if (pend) {
    // Idempotent retry: Morse + Walrus already done, only Arc is missing.
    ({ revisionIndex, objectId: newObjectId, author } = pend);
    mark("morseRevision");
    mark("certified");
    mark("readback");
    return finishArc(deps, input, done, { blobId, originalHex, revisionIndex, newObjectId, author, endEpoch: pend.endEpoch, certifiedEpoch: pend.certifiedEpoch, readSha: pend.sha });
  }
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

  // 6. certified on Walrus
  const st = await deps.blobStatus(blobId).catch(() => ({ certified: false } as { certified: boolean; endEpoch?: number; initialCertifiedEpoch?: number }));
  if (!st.certified || st.endEpoch === undefined) throw fail("NOT_CERTIFIED", "restored blob is not certified on Walrus", done, 502);
  mark("certified");

  // 7. readback must hash to the original
  let readSha: string;
  try {
    readSha = deps.sha256(await deps.readAggregator(blobId));
  } catch (e: any) {
    throw fail("READBACK_MISMATCH", `could not read the blob back: ${e.message}`, done, 502);
  }
  if (readSha.toLowerCase() !== f.sha256.toLowerCase())
    throw fail("READBACK_MISMATCH", "bytes read back differ from the original sha256", done, 502);
  mark("readback");

  pendingArc.set(f.id, { rescuer, revisionIndex, objectId: newObjectId, author, endEpoch: st.endEpoch, certifiedEpoch: st.initialCertifiedEpoch, sha: readSha });
  return finishArc(deps, input, done, { blobId, originalHex, revisionIndex, newObjectId, author, endEpoch: st.endEpoch, certifiedEpoch: st.initialCertifiedEpoch, readSha });
}

async function finishArc(
  deps: Deps,
  input: RestoreInput,
  done: RestoreStep[],
  p: { blobId: string; originalHex: Hex; revisionIndex: number; newObjectId: string; author?: string; endEpoch: number; certifiedEpoch?: number; readSha: string },
): Promise<RestoreResult> {
  const { fragment: f, rescuer } = input;
  const mark = (s: RestoreStep) => (done.push(s), input.onStep?.(s));
  const { blobId, originalHex, revisionIndex, newObjectId, author, readSha } = p;
  const st = { endEpoch: p.endEpoch, initialCertifiedEpoch: p.certifiedEpoch };
  // 8. Arc payout
  let tx: { txHash: Hex; amount: bigint };
  try {
    tx = await deps.release({ fragmentId: f.id, rescuer, blobIdHex: blobIdToBytes32(blobId), morseRevision: revisionIndex, suiObjectIdHex: suiObjectIdToBytes32(newObjectId) });
  } catch (e: any) {
    throw fail("ARC_FAILED", `Arc release failed (Morse revision ${revisionIndex} is already published; retry to pay): ${e.message}`, done, 502);
  }
  mark("arcRelease");
  pendingArc.delete(f.id);

  return {
    ok: true,
    fragmentId: f.id,
    blobId,
    blobIdHex: blobIdToBytes32(blobId),
    originalBlobId: f.originalBlobId,
    sameBlobId: true,
    morse: { entryId: f.entryId, revisionIndex, author },
    sui: { previousObjectId: f.originalObjectId, newObjectId, certifiedEpoch: st.initialCertifiedEpoch, endEpoch: st.endEpoch },
    readbackSha256: readSha,
    arc: { txHash: tx.txHash, rescuer, amount: tx.amount.toString(), explorerUrl: arcTxUrl(input.network ?? "testnet", tx.txHash) },
    steps: done,
  };
}
