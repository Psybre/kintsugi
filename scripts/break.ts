/**
 * Delete one long-lived shard's Blob object and wait until it is BROKEN.
 * BROKEN = aggregator is not 200, or the Blob object is deleted, uncertified, or expired.
 * Mortal shards (shard-01..06) are refused.
 *
 * Run: node --experimental-strip-types scripts/break.ts <id>
 */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { loadEnv, loadManifest, morseHeadObject, repoRoot, shardStatus, storageNetwork } from "./fragment-status.ts";

function walrus(args: string[]): void {
  const bin = process.env.WALRUS_BIN || "walrus";
  const config = process.env.WALRUS_CONFIG;
  const full = config ? ["--config", config, ...args] : args;
  execFileSync(bin, full, { stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function main(): Promise<void> {
  const id = Number(process.argv[2]);
  if (!Number.isInteger(id) || id < 1) {
    console.error("usage: node --experimental-strip-types scripts/break.ts <id>");
    process.exitCode = 1;
    return;
  }
  if (id <= 6) {
    console.error(`refusing to delete shard ${id}; mortal shards must die on their own`);
    process.exitCode = 1;
    return;
  }
  loadEnv();
  const net = storageNetwork();
  const manifestPath = resolve(repoRoot(), "config", `fragments.${net}.json`);
  if (!existsSync(manifestPath)) {
    console.error(`no ${manifestPath}; break waits for the seed`);
    process.exitCode = 1;
    return;
  }
  const fragment = loadManifest(net).fragments.find((item) => item.id === id);
  if (!fragment || fragment.mortal) {
    console.error(`refusing fragment ${id}; only a long-lived shard in the manifest can be deleted`);
    process.exitCode = 1;
    return;
  }
  const objectId = morseHeadObject(fragment.entryId, net) ?? fragment.originalObjectId;
  const before = await shardStatus(fragment, net, objectId);
  if (before.status === "BROKEN") {
    console.log(`${fragment.slug} is already BROKEN (HEAD ${before.aggregatorStatus}, object ${before.objectExists ? "present" : "deleted"} ${objectId})`);
    return;
  }
  console.log(`deleting ${fragment.slug} object ${objectId} on ${net}`);
  walrus(["--context", net, "delete", "--object-ids", objectId, "--yes", "--no-status-check"]);
  for (let attempt = 1; attempt <= 40; attempt++) {
    await sleep(15_000);
    const row = await shardStatus(fragment, net, objectId);
    console.log(`check ${attempt} ${row.status} HEAD ${row.aggregatorStatus} object ${row.objectExists ? "present" : "deleted"}`);
    if (row.status === "BROKEN") {
      console.log(`${fragment.slug} is BROKEN`);
      return;
    }
  }
  console.error(`${fragment.slug} was not BROKEN after 10 minutes`);
  process.exitCode = 1;
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
