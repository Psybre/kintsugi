import { CliError, findKey, parseJsonOutput, run } from "./exec";

const bin = () => process.env.MORSE_BIN ?? "morse";
const base = () => ["--json", "--network", process.env.MORSE_NETWORK ?? process.env.KINTSUGI_NETWORK ?? "testnet"];
const env = () => ({ MORSE_PRIVATE_KEY: process.env.MORSE_PRIVATE_KEY });
const J = (out: string) => parseJsonOutput("morse", out);
const go = (args: string[], timeoutMs = 180_000) => run("morse", bin(), [...base(), ...args], { env: env(), timeoutMs });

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

/** Normalises `morse --json entry get`. Field names are checked defensively: see docs gaps. */
export function normaliseEntry(entryId: string | number, raw: any): MorseEntry {
  const revs: any[] = findKey(raw, "revisions") ?? [];
  const revisions = (Array.isArray(revs) ? revs : []).map((r, i) => ({
    index: i,
    blobObjectId: findKey(r, "blobObjectId", "blobId", "id") as string | undefined,
    contentType: findKey(r, "contentType") as string | undefined,
    author: findKey(r, "author") as string | undefined,
  }));
  const head = findKey(raw, "publicHead");
  return {
    entryId: String(entryId),
    name: findKey(raw, "name"),
    revisions,
    publicHead: head === undefined ? undefined : Number(head),
    raw,
  };
}

export async function entryGet(entryId: string | number): Promise<MorseEntry> {
  return normaliseEntry(entryId, J(await go(["entry", "get", String(entryId)])));
}

/** Reads entry content to a file (bytes). `viaAggregator` is recommended for fresh uploads on testnet. */
export async function entryRead(entryId: string | number, outPath: string, rev?: number, viaAggregator = true): Promise<void> {
  const args = ["entry", "read", String(entryId)];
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
  const out = await go(["revision", "publish-direct", String(entryId), "--file", file, "--content-type", contentType, "--epochs", String(epochs)], 300_000);
  let raw: unknown = undefined;
  try {
    raw = J(out);
  } catch {}
  // Prefer re-reading the entry for the authoritative index (works whatever the publish output looks like).
  const entry = await entryGet(entryId);
  if (entry.revisions.length === 0) throw new CliError("morse", "PARSE", "entry has no revisions after publish");
  return { revisionIndex: entry.publicHead ?? entry.revisions.length - 1, raw };
}

export async function listEntries(): Promise<unknown> {
  return J(await go(["entry", "list", "--all"]));
}

export async function morseVersion(): Promise<string> {
  return (await run("morse", bin(), ["--version"], { timeoutMs: 10_000 })).trim();
}
