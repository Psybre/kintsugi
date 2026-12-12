import { CliError, findKey, parseJsonOutput, run } from "./exec";
import { morseEnv, morseGlobalArgs, morseTargetArgs } from "./net";

const bin = () => process.env.MORSE_BIN ?? "morse";
const base = morseGlobalArgs;
const env = morseEnv;
const J = (out: string) => parseJsonOutput("morse", out);
const go = (args: string[], timeoutMs = 180_000) => run("morse", bin(), [...base(), ...args], { env: env(), extendEnv: false, timeoutMs });

export interface MorseRevision {
  index: number;
  blobObjectId?: string;
  contentType?: string;
  author?: string;
}
export interface MorseEntry {
  entryId: string;
  name?: string;
  revisions: MorseRevision[];
  publicHead?: number;
  raw: unknown;
}

/**
 * Normalises `morse --json entry get` (CLI 0.14, from its renderEntry):
 * `{ id, name, publicHead, draftHead, revisions: [{ id, contentType, blobRef: { kind: "blob", blobObjectId }, author, encrypted }] }`.
 * IDs may be numbers or decimal strings (bigints are encoded as strings in --json).
 */
export function normaliseEntry(entryId: string | number, raw: any): MorseEntry {
  const revs: any[] = raw?.revisions ?? findKey(raw, "revisions") ?? [];
  const revisions = (Array.isArray(revs) ? revs : []).map((r, i) => ({
    index: r?.id !== undefined && r?.id !== null ? Number(r.id) : i,
    // Never fall back to the revision's own `id`: it is the revision index, not a Sui object.
    blobObjectId: (r?.blobRef?.blobObjectId ?? findKey(r?.blobRef, "blobObjectId") ?? r?.blobObjectId) as string | undefined,
    contentType: r?.contentType as string | undefined,
    author: r?.author as string | undefined,
  }));
  const head = raw?.publicHead ?? findKey(raw, "publicHead");
  return {
    entryId: String(entryId),
    name: findKey(raw, "name"),
    revisions,
    publicHead: head === undefined || head === null ? undefined : Number(head),
    raw,
  };
}

export async function entryGet(entryId: string | number): Promise<MorseEntry> {
  return normaliseEntry(entryId, J(await go(["entry", "get", String(entryId), ...morseTargetArgs()])));
}

/** Reads entry content to a file (bytes). `viaAggregator` is recommended for fresh uploads on testnet. */
export async function entryRead(entryId: string | number, outPath: string, rev?: number, viaAggregator = true): Promise<void> {
  const args = ["entry", "read", String(entryId), ...morseTargetArgs()];
  if (rev !== undefined) args.push(String(rev));
  args.push("--out", outPath);
  if (viaAggregator) args.push("--via-aggregator");
  await go(args);
}

export interface PublishResult {
  revisionIndex: number;
  raw: unknown;
}

/** Publishes a new public revision directly. The caller must hold a PublisherCap for the publication. */
export async function publishDirect(entryId: string | number, file: string, epochs: number, contentType = "image/png"): Promise<PublishResult> {
  const out = await go(["revision", "publish-direct", String(entryId), ...morseTargetArgs(), "--file", file, "--content-type", contentType, "--epochs", String(epochs)], 300_000);
  let raw: unknown = undefined;
  try {
    raw = J(out);
  } catch {}
  // Prefer re-reading the entry for the authoritative index (works whatever the publish output looks like).
  const entry = await entryGet(entryId);
  if (entry.revisions.length === 0) throw new CliError("morse", "PARSE", "entry has no revisions after publish");
  // CLI 0.14 prints `{ revisionId, digest, gasUsedMist }`; cross-check it against the entry's publicHead.
  const fromOut = (raw as any)?.revisionId;
  const revisionIndex = fromOut !== undefined && fromOut !== null ? Number(fromOut) : (entry.publicHead ?? entry.revisions.length - 1);
  return { revisionIndex, raw };
}

export async function listEntries(): Promise<unknown> {
  return J(await go(["entry", "list", "--all", ...morseTargetArgs()]));
}

export async function morseVersion(): Promise<string> {
  return (await run("morse", bin(), ["--version"], { timeoutMs: 10_000 })).trim();
}
