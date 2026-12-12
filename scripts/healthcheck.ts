/**
 * Report every shard: current epoch, end epoch, aggregator HEAD, and whether it is BROKEN.
 * BROKEN = aggregator is not 200, or the Blob object is deleted, uncertified, or expired.
 *
 * Run: node --experimental-strip-types scripts/healthcheck.ts
 */
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { loadEnv, loadManifest, repoRoot, shardStatus } from "./fragment-status.ts";

async function main(): Promise<void> {
  loadEnv();
  const net = process.env.KINTSUGI_NETWORK === "mainnet" ? "mainnet" : "testnet";
  const path = resolve(repoRoot(), "config", `fragments.${net}.json`);
  if (!existsSync(path)) {
    console.log(`no ${path}; healthcheck waits for the seed`);
    return;
  }
  const manifest = loadManifest(net);
  const rows = [];
  for (const fragment of manifest.fragments) rows.push(await shardStatus(fragment, net));
  const epoch = rows.find((row) => row.currentEpoch !== undefined)?.currentEpoch;
  console.log(`network=${net} epoch=${epoch ?? "unknown"} publication=${manifest.publicationId}`);
  for (const row of rows) {
    const head = row.aggregatorStatus === "error" ? "HEAD error" : `HEAD ${row.aggregatorStatus}`;
    const object = row.objectExists ? `object end=${row.endEpoch ?? "?"}` : "object deleted";
    console.log(`${row.slug} ${row.mortal ? "mortal" : "long"} ${row.status} ${head} ${object}`);
  }
  const dead = rows.filter((row) => row.mortal && row.status === "BROKEN").map((row) => row.slug);
  console.log(dead.length ? `dead mortal shards: ${dead.join(", ")}` : "dead mortal shards: none");
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
