import { createHash } from "node:crypto";
import { WALRUS_AGGREGATOR } from "@kintsugi/shared";
import { CliError, findKey, parseJsonOutput, run } from "./exec";

const bin = () => process.env.WALRUS_BIN ?? "walrus";
const cfg = () => (process.env.WALRUS_CONFIG ? ["--config", process.env.WALRUS_CONFIG] : []);
const aggregator = () => {
  const net = process.env.KINTSUGI_NETWORK === "mainnet" ? "mainnet" : "testnet";
  const a = process.env.WALRUS_AGGREGATOR_URL ?? WALRUS_AGGREGATOR[net];
  return a.replace(/\/+$/, "");
};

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
    if (e instanceof CliError && e.kind === "EXIT") return { raw: e.stderr, state: "nonexistent", certified: false };
    throw e;
  }
  const raw = J(out);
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
