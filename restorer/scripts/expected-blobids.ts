// Usage:
//   tsx scripts/expected-blobids.ts compute   -> computes blob ids of art/out/shards twice (no upload) and writes config/fragments.expected.testnet.json
//   tsx scripts/expected-blobids.ts check     -> after the seed, compares config/fragments.testnet.json against the expected ids
import { config } from "dotenv";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { blobIdToBytes32 } from "@kintsugi/shared";
import { computeBlobId } from "../src/walrus";

const root = resolve(import.meta.dirname, "../..");
config({ path: resolve(root, ".env") });
const expectedPath = resolve(root, "config/fragments.expected.testnet.json");
const mode = process.argv[2];

if (mode === "compute") {
  const out: any[] = [];
  for (let id = 1; id <= 12; id++) {
    const slug = `shard-${String(id).padStart(2, "0")}`;
    const file = resolve(root, `art/out/shards/${slug}.png`);
    const sha256 = createHash("sha256").update(readFileSync(file)).digest("hex");
    const a = await computeBlobId(file);
    const b = await computeBlobId(file);
    if (a !== b) throw new Error(`${slug}: blob id not deterministic (${a} vs ${b})`);
    out.push({ id, slug, mortal: id <= 6, sha256, expectedBlobId: a, expectedBlobIdHex: blobIdToBytes32(a) });
    console.log(slug, a);
  }
  writeFileSync(expectedPath, JSON.stringify({ note: "Computed locally with `walrus blob-id` (no upload). Draft: NOT registered in the contract. Verify after the seed with scripts/expected-blobids.ts check.", fragments: out }, null, 2) + "\n");
  console.log("wrote", expectedPath);
} else if (mode === "check") {
  const exp = JSON.parse(readFileSync(expectedPath, "utf8")).fragments as any[];
  const real = JSON.parse(readFileSync(resolve(root, "config/fragments.testnet.json"), "utf8")).fragments as any[];
  let bad = 0;
  for (const e of exp) {
    const r = real.find((x) => x.id === e.id);
    const okBlob = r?.originalBlobId === e.expectedBlobId;
    const okSha = r?.sha256?.toLowerCase() === e.sha256;
    if (!okBlob || !okSha) bad++;
    console.log(e.slug, okBlob && okSha ? "OK" : `MISMATCH blob=${okBlob} sha=${okSha}`);
  }
  if (bad) { console.error(`${bad} mismatch(es): DO NOT register in the contract`); process.exit(1); }
  console.log("all 12 stored blob ids match the precomputed ones");
} else console.error("usage: compute | check"), process.exit(2);
