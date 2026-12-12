/**
 * Seed the testnet artwork once Walrus accepts stores.
 *
 *   node --experimental-strip-types scripts/seed.ts --check
 *   node --experimental-strip-types scripts/seed.ts
 *
 * --check only hashes the PNGs and computes blob IDs. It does not upload.
 * A full run refuses to start when config/fragments.testnet.json already exists,
 * and it never re-uploads a shard recorded in demo/seed-progress.json.
 * shard-01..06 are stored with --epochs 1. Do not run this twice.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { blobIdToBytes32 } from "../shared/src/blobId.ts";
import { getBlobObject, SUI_GRAPHQL } from "../shared/src/verify/sui.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const checkOnly = process.argv.includes("--check");

const FROZEN_SHA256: Record<string, string> = {
  "shard-01": "de6acec3e7f132ffbd6af97a439b27cfc285d1f3736ae0274da7a486950002ef",
  "shard-02": "87b786f6e779d19f9f580bc02187713e1e42aa00fdfb161e2762e1474311cdbf",
  "shard-03": "6a51035875c3f0a0d3699f689e57c098f42e76027fe6801c4a27c66369d55149",
  "shard-04": "3f58b29699c76bd06ac9f931f927364e173dd002a43dba8175b3cc388265c4ac",
  "shard-05": "e99a7da08d0b00f67a6269ee3ed07f11cb63c8942bafc31feb0c801ddf6617ba",
  "shard-06": "22a1fe60d56ec56ec06029ff0a61acd078ca50a947689d01bc9a0a256630cd59",
  "shard-07": "e22304536c628d993f503cb947f1e99b701f9bff0a0a68da10cd89b0df7eff99",
  "shard-08": "e26ce73231a74cd281ef8be6c4a74854e854ba346935dcf3fa2e101d8cabb448",
  "shard-09": "7cbaa43eb49ea8d9f934b3e2bc74def51be37699aac4df5d1c13a7152f5880a2",
  "shard-10": "d4782e3feac481c8bd6fdf1c600be875b389ba77d4f4cf0060af1283ad1df481",
  "shard-11": "22bc9181ad1738800127c65a1b7f2577cbe4b8d25920c65f3fc239f9bfd8bd88",
  "shard-12": "1ad11f804ff3110cddad08ea240b85def185b7addffbf40262a037e9b3cd1c90",
};

interface Expected {
  id: number;
  slug: string;
  sha256: string;
  expectedBlobId: string;
  expectedBlobIdHex: string;
}

interface ProgressShard {
  entryId: number;
  blobId: string;
  blobObjectId: string;
  endEpoch?: number;
}

interface Progress {
  slug: string;
  publicationId: string;
  shards: Record<string, ProgressShard>;
  manifestEntryId?: number;
}

function loadEnv(): void {
  for (const line of readFileSync(resolve(root, ".env"), "utf8").split(/\n/)) {
    if (!line || line.startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i < 1) continue;
    const key = line.slice(0, i);
    if (process.env[key] === undefined) process.env[key] = line.slice(i + 1).trim();
  }
}

function setEnv(key: string, value: string): void {
  const path = resolve(root, ".env");
  const lines = readFileSync(path, "utf8").split(/\n/);
  let found = false;
  const next = lines.map((line) => {
    if (line.startsWith(`${key}=`)) {
      found = true;
      return `${key}=${value}`;
    }
    return line;
  });
  if (!found) next.push(`${key}=${value}`);
  writeFileSync(path, next.join("\n"));
}

function parseJson(text: string): any {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = Math.min(...["{", "["].map((c) => (trimmed.indexOf(c) < 0 ? Infinity : trimmed.indexOf(c))));
    if (Number.isFinite(start)) return JSON.parse(trimmed.slice(start));
    throw new Error(`non-JSON output: ${trimmed.slice(0, 180)}`);
  }
}

function redact(text: string): string {
  return text.replace(/suiprivkey\S+/g, "[redacted]").slice(0, 500);
}

function morse(args: string[], timeout = 600_000): any {
  const bin = process.env.MORSE_BIN || "morse";
  try {
    const out = execFileSync(bin, ["--json", "--yes", "--network", "testnet", ...args], {
      encoding: "utf8",
      timeout,
      windowsHide: true,
      env: process.env,
    });
    return parseJson(out);
  } catch (error) {
    const stderr = String((error as { stderr?: string }).stderr ?? (error as Error).message);
    throw new Error(`morse ${args[0] ?? ""} failed: ${redact(stderr)}`);
  }
}

function localBlobId(file: string): string {
  const bin = process.env.WALRUS_BIN || "walrus";
  const config = process.env.WALRUS_CONFIG;
  const args = config ? ["--config", config, "blob-id", file, "--json"] : ["blob-id", file, "--json"];
  const out = execFileSync(bin, args, { encoding: "utf8", windowsHide: true });
  const id = parseJson(out).blobId;
  if (typeof id !== "string") throw new Error(`walrus blob-id returned no blobId for ${file}`);
  return id;
}

function shardFile(slug: string): string {
  return resolve(root, "art", "out", "shards", `${slug}.png`);
}

function verifyFiles(expected: Expected[]): void {
  for (const row of expected) {
    const frozen = FROZEN_SHA256[row.slug];
    if (!frozen || frozen !== row.sha256) throw new Error(`${row.slug} expected file does not match the frozen hash`);
    const file = shardFile(row.slug);
    const sha = createHash("sha256").update(readFileSync(file)).digest("hex");
    if (sha !== frozen) throw new Error(`${row.slug} sha256 ${sha} != frozen ${frozen}`);
    const blobId = localBlobId(file);
    if (blobId !== row.expectedBlobId) throw new Error(`${row.slug} blob id ${blobId} != ${row.expectedBlobId}`);
    const hex = blobIdToBytes32(blobId);
    if (hex.toLowerCase() !== row.expectedBlobIdHex.toLowerCase()) {
      throw new Error(`${row.slug} bytes32 ${hex} != ${row.expectedBlobIdHex}`);
    }
    console.log(`${row.slug} sha256 ok blob id ok`);
  }
}

function progressPath(): string {
  return resolve(root, "demo", "seed-progress.json");
}

function readProgress(): Progress | undefined {
  const path = progressPath();
  if (!existsSync(path)) return undefined;
  return JSON.parse(readFileSync(path, "utf8")) as Progress;
}

function writeProgress(progress: Progress): void {
  mkdirSync(dirname(progressPath()), { recursive: true });
  writeFileSync(progressPath(), JSON.stringify(progress, null, 2) + "\n");
}

function ensurePublication(progress: Progress | undefined): Progress {
  if (progress?.publicationId) return progress;
  const preferred = "kintsugi-psybre";
  let slug = preferred;
  let created: any;
  try {
    created = morse(["publication", "create", "--name", "Kintsugi", "--slug", slug]);
  } catch (error) {
    slug = `${preferred}-${Math.random().toString(16).slice(2, 6)}`;
    console.log(`slug ${preferred} was not created (${(error as Error).message.split("\n")[0]}); trying ${slug}`);
    created = morse(["publication", "create", "--name", "Kintsugi", "--slug", slug]);
  }
  const publicationId = String(created.publicationId ?? "");
  if (!publicationId.startsWith("0x")) throw new Error("publication create did not return publicationId");
  const next: Progress = { slug, publicationId, shards: {} };
  writeProgress(next);
  console.log(`publication ${next.publicationId}`);
  return next;
}

function ensureCollection(publicationId: string, name: string): void {
  try {
    morse(["collection", "create", name, "--mode", "blob", "--publication", publicationId]);
    console.log(`collection ${name}`);
  } catch (error) {
    const message = (error as Error).message;
    if (/exist|already/i.test(message)) {
      console.log(`collection ${name} already exists`);
      return;
    }
    throw error;
  }
}

async function addShard(progress: Progress, row: Expected): Promise<ProgressShard> {
  const saved = progress.shards[String(row.id)];
  if (saved) {
    console.log(`${row.slug} already stored as entry ${saved.entryId}; not uploading again`);
    return saved;
  }
  const epochs = row.id <= 6 ? 1 : 5;
  const added = morse([
    "entry",
    "add",
    row.slug,
    "--file",
    shardFile(row.slug),
    "--content-type",
    "image/png",
    "--epochs",
    String(epochs),
    "--publication",
    progress.publicationId,
    "--collection",
    "shards",
  ]);
  const blobId = String(added.blobId ?? "");
  const blobObjectId = String(added.blobObjectId ?? "");
  const entryId = Number(added.entryId);
  if (blobId !== row.expectedBlobId) throw new Error(`${row.slug} stored blob id ${blobId} != ${row.expectedBlobId}`);
  if (!blobObjectId.startsWith("0x") || !Number.isInteger(entryId)) {
    throw new Error(`${row.slug} entry add did not return entryId and blobObjectId`);
  }
  const object = await getBlobObject(SUI_GRAPHQL.testnet, blobObjectId).catch(() => undefined);
  const record: ProgressShard = { entryId, blobId, blobObjectId, endEpoch: object?.endEpoch };
  progress.shards[String(row.id)] = record;
  writeProgress(progress);
  console.log(`${row.slug} entry ${entryId} object ${blobObjectId} end ${record.endEpoch ?? "?"}`);
  return record;
}

async function main(): Promise<void> {
  if ((process.env.KINTSUGI_NETWORK ?? "testnet") === "mainnet") {
    throw new Error("refusing to seed mainnet");
  }
  loadEnv();
  const manifestPath = resolve(root, "config", "fragments.testnet.json");
  if (existsSync(manifestPath)) throw new Error(`${manifestPath} already exists; refusing a second upload`);
  const expected = JSON.parse(readFileSync(resolve(root, "config", "fragments.expected.testnet.json"), "utf8")).fragments as Expected[];
  if (expected.length !== 12) throw new Error("expected fragment list is not 12 long");
  verifyFiles(expected);
  if (checkOnly) {
    console.log("check only: hashes and blob ids match. nothing was uploaded");
    return;
  }
  const polygons = JSON.parse(readFileSync(resolve(root, "art", "out", "polygons.json"), "utf8"));
  const shape = new Map<number, { polygon?: [number, number][]; bbox?: { x: number; y: number; w: number; h: number } }>();
  for (const item of polygons.fragments ?? []) shape.set(item.id, { polygon: item.polygon, bbox: item.bbox });

  const progress = ensurePublication(readProgress());
  ensureCollection(progress.publicationId, "shards");
  ensureCollection(progress.publicationId, "meta");
  for (const row of expected) await addShard(progress, row);

  const fragments = expected.map((row) => {
    const stored = progress.shards[String(row.id)];
    if (!stored) throw new Error(`${row.slug} was not stored`);
    const drawn = shape.get(row.id);
    return {
      id: row.id,
      slug: row.slug,
      entryId: stored.entryId,
      originalBlobId: stored.blobId,
      originalBlobIdHex: blobIdToBytes32(stored.blobId),
      originalObjectId: stored.blobObjectId,
      sha256: row.sha256,
      epochsAtSeed: row.id <= 6 ? 1 : 5,
      mortal: row.id <= 6,
      endEpoch: stored.endEpoch,
      polygon: drawn?.polygon,
      bbox: drawn?.bbox,
      file: `art/out/shards/${row.slug}.png`,
    };
  });
  const manifest = {
    work: "Kintsugi #1",
    network: "testnet" as const,
    canvas: polygons.canvas ?? { width: 1200, height: 1200 },
    publicationId: progress.publicationId,
    collections: { shards: "shards", meta: "meta" },
    manifestEntryId: progress.manifestEntryId ?? 0,
    fragments,
  };
  const manifestFile = resolve(root, "demo", "manifest.json");
  writeFileSync(manifestFile, JSON.stringify(manifest, null, 2) + "\n");
  if (progress.manifestEntryId === undefined) {
    const added = morse([
      "entry",
      "add",
      "manifest",
      "--file",
      manifestFile,
      "--content-type",
      "application/json",
      "--epochs",
      "10",
      "--publication",
      progress.publicationId,
      "--collection",
      "meta",
    ]);
    progress.manifestEntryId = Number(added.entryId);
    if (!Number.isInteger(progress.manifestEntryId)) throw new Error("manifest entry add did not return entryId");
    writeProgress(progress);
    manifest.manifestEntryId = progress.manifestEntryId;
    writeFileSync(manifestFile, JSON.stringify(manifest, null, 2) + "\n");
  }
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
  const copies = resolve(root, "demo", "rescuer-copies");
  mkdirSync(copies, { recursive: true });
  for (const row of expected) copyFileSync(shardFile(row.slug), resolve(copies, `${row.slug}.png`));
  setEnv("MORSE_PUBLICATION", progress.publicationId);
  setEnv("MORSE_COLLECTION_SHARDS", "shards");
  console.log(`wrote ${manifestPath}`);
  console.log(`publication ${progress.publicationId} manifest entry ${manifest.manifestEntryId}`);
  console.log("log this seed in AGENTS.md section 9, including walrus info epoch");
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
