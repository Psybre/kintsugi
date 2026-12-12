// Read-only probe of the storage + arc wiring (no stores, no deletes, no transactions).
// Usage (from restorer/): STORAGE_NETWORK=mainnet ARC_NETWORK=testnet tsx scripts/storage-readonly.ts <shard.png> [entryId]
import "../src/env";
import * as walrus from "../src/walrus.ts";
import * as morse from "../src/morse.ts";
import * as arc from "../src/arc.ts";
const f = process.argv[2] ?? "../demo/rescuer-copies/shard-07.png";
const id = await walrus.computeBlobId(f);
console.log("computed blob id", id, id === "aDIt_lAeQMZlFyPEVkwAaM-qk74ycmsMILiGZG5zwyg" ? "MATCH" : "MISMATCH");
console.log("sha256", walrus.sha256(new Uint8Array(await (await import("node:fs/promises")).readFile(f))));
console.log("status", JSON.stringify({ ...(await walrus.blobStatus(id)), raw: undefined }));
console.log("epoch", await walrus.currentEpoch());
console.log("aggregator HEAD", await walrus.headAggregator(id));
const e = await morse.entryGet(process.argv[3] ?? 0);
console.log("morse entry", JSON.stringify({ name: e.name, publicHead: e.publicHead, revisions: e.revisions }));
console.log("arc pool #7 (testnet)", JSON.stringify(await arc.poolOf(7), (_k, v) => typeof v === "bigint" ? v.toString() : v));
