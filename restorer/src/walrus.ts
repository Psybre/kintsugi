import { createHash } from "node:crypto";
import { CliError, findKey, parseJsonOutput, run } from "./exec";
import { aggregatorUrl, walrusGlobalArgs } from "./net";

const bin = () => process.env.WALRUS_BIN ?? "walrus";
const cfg = walrusGlobalArgs;
const aggregator = aggregatorUrl;

const J = (out: string) => parseJsonOutput("walrus", out);

/** Computes the blob ID of a file WITHOUT storing it. */
export async function computeBlobId(file: string): Promise<string> {
  const out = await run("walrus", bin(), [...cfg(), "blob-id", file, "--json"]);
  let id: unknown;
  try {
    id = findKey(J(out), "blobId");
  } catch {
    id = out.trim().split(/\s+/).pop(); // plain output fallback
  }
  if (typeof id !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(id))
    throw new CliError("walrus", "PARSE", `could not read blob id from: ${out.slice(0, 200)}`);
  return id;
}

export interface BlobStatus {
  raw: unknown;
  state: "permanent" | "deletable" | "invalid" | "nonexistent" | "unknown";
  certified: boolean;
  endEpoch?: number;
  initialCertifiedEpoch?: number;
}

export async function blobStatus(blobId: string): Promise<BlobStatus> {
  let out: string;
  try {
    out = await run("walrus", bin(), [...cfg(), "blob-status", "--blob-id", blobId, "--json"]);
  } catch (e) {
    // Only a "does not exist" answer means nonexistent. Transport errors (RPC overload, TLS interception…)
    // are unknown and must throw: reading them as "deleted" would make a live shard look broken.
    if (e instanceof CliError && e.kind === "EXIT" && /nonexistent|does not exist|not found|not registered/i.test(e.stderr ?? ""))
      return { raw: e.stderr, state: "nonexistent", certified: false };
    throw e;
  }
  return parseBlobStatus(J(out));
}

/**
 * walrus 1.62 `blob-status --json` carries no end epoch for deletable blobs:
 * `{"status":{"deletable":{"initialCertifiedEpoch":45,"deletableCounts":{…}}}}`. endEpoch is then undefined;
 * read the end epoch from the Blob object (storage.end_epoch) instead.
 */
export function parseBlobStatus(raw: unknown): BlobStatus {
  const s = JSON.stringify(raw).toLowerCase();
  const state: BlobStatus["state"] = s.includes("nonexistent")
    ? "nonexistent"
    : s.includes("invalid")
      ? "invalid"
      : s.includes("deletable")
        ? "deletable"
        : s.includes("permanent")
          ? "permanent"
          : "unknown";
  const endEpoch = findKey(raw, "endEpoch");
  const cert = findKey(raw, "initialCertifiedEpoch");
  return {
    raw,
    state,
    certified: state === "permanent" || state === "deletable",
    endEpoch: endEpoch === undefined ? undefined : Number(endEpoch),
    initialCertifiedEpoch: cert === undefined ? undefined : Number(cert),
  };
}

/** Current Walrus epoch from `walrus info`. */
export async function currentEpoch(): Promise<number> {
  const raw = J(await run("walrus", bin(), [...cfg(), "info", "--json"]));
  const e = findKey(raw, "currentEpoch", "epoch");
  if (e === undefined) throw new CliError("walrus", "PARSE", "no epoch in `walrus info --json`");
  return Number(e);
}

export async function walrusVersion(): Promise<string> {
  return (await run("walrus", bin(), ["--version"], { timeoutMs: 10_000 })).trim();
}

/** Deletes a deletable blob by Sui Blob object ID (demo `break`). */
export async function deleteBlob(objectId: string): Promise<void> {
  await run("walrus", bin(), [...cfg(), "delete", "--object-ids", objectId, "--yes"], { timeoutMs: 180_000 });
}

/** HEAD on the aggregator: true iff it serves the blob (200). */
export async function headAggregator(blobId: string, timeoutMs = 15_000): Promise<boolean> {
  const r = await fetch(`${aggregator()}/v1/blobs/${blobId}`, { method: "HEAD", signal: AbortSignal.timeout(timeoutMs) });
  return r.status === 200;
}

export async function readAggregator(blobId: string, timeoutMs = 60_000): Promise<Buffer> {
  const r = await fetch(`${aggregator()}/v1/blobs/${blobId}`, { signal: AbortSignal.timeout(timeoutMs) });
  if (!r.ok) throw new CliError("walrus", "EXIT", `aggregator returned ${r.status} for ${blobId}`);
  const len = Number(r.headers.get("content-length") ?? 0);
  if (len > 20 * 1024 * 1024) throw new CliError("walrus", "EXIT", "aggregator blob too large");
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > 20 * 1024 * 1024) throw new CliError("walrus", "EXIT", "aggregator blob too large");
  return buf;
}

export const sha256 = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
