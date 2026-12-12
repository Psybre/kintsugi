/**
 * Report every shard: current epoch, end epoch, aggregator HEAD, and whether it is BROKEN.
 * BROKEN = aggregator is not 200, or the Blob object is deleted, uncertified, or expired.
 *
 * Run: node --experimental-strip-types scripts/healthcheck.ts
 */
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { loadEnv, loadManifest, morseHeadObject, repoRoot, shardStatus, storageNetwork } from "./fragment-status.ts";

async function main(): Promise<void> {
  loadEnv();
  const net = storageNetwork();
  const path = resolve(repoRoot(), "config", `fragments.${net}.json`);
  if (!existsSync(path)) {
    console.log(`no ${path}; healthcheck waits for the seed`);
    return;
  }
  const manifest = loadManifest(net);
  const rows = [];
  for (const fragment of manifest.fragments) {
    const objectId = morseHeadObject(fragment.entryId, net) ?? fragment.originalObjectId;
    rows.push(await shardStatus(fragment, net, objectId));
  }
  const epoch = rows.find((row) => row.currentEpoch !== undefined)?.currentEpoch;
  console.log(`network=${net} epoch=${epoch ?? "unknown"} publication=${manifest.publicationId}`);
  for (const row of rows) {
    const head = row.aggregatorStatus === "error" ? "HEAD error" : `HEAD ${row.aggregatorStatus}`;
    const object = row.objectExists ? `object ${row.objectId} end=${row.endEpoch ?? "?"}` : `object ${row.objectId} deleted`;
    console.log(`${row.slug} ${row.mortal ? "mortal" : "long"} ${row.status} ${head} ${object}`);
  }
  const dead = rows.filter((row) => row.mortal && row.status === "BROKEN").map((row) => row.slug);
  console.log(dead.length ? `dead mortal shards: ${dead.join(", ")}` : "dead mortal shards: none");
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
