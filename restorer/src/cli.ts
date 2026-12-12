import "dotenv/config";
import { resolve } from "node:path";
import { loadManifest } from "@kintsugi/shared/node";
import type { Hex } from "@kintsugi/shared";
import * as walrus from "./walrus";
import * as morse from "./morse";
import * as arc from "./arc";
import { restore, RestoreFailure, type Deps } from "./verify";

export const realDeps: Deps = {
  computeBlobId: walrus.computeBlobId,
  headAggregator: walrus.headAggregator,
  blobStatus: walrus.blobStatus,
  readAggregator: walrus.readAggregator,
  sha256: walrus.sha256,
  publishDirect: morse.publishDirect,
  entryGet: morse.entryGet,
  release: arc.release,
};

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const cmd = process.argv[2];
  if (cmd !== "restore") {
    console.error("usage: kintsugi restore --id <n> --file <path> --rescuer 0x… [--epochs 5]");
    process.exit(2);
  }
  const id = Number(arg("id"));
  const file = arg("file");
  const rescuer = arg("rescuer") as Hex | undefined;
  if (!id || !file || !rescuer) throw new Error("--id, --file and --rescuer are required");
  const manifest = loadManifest((process.env.KINTSUGI_NETWORK as any) ?? "testnet");
  const fragment = manifest.fragments.find((f) => f.id === id);
  if (!fragment) throw new Error(`fragment ${id} not in manifest`);
  try {
    const r = await restore(realDeps, {
      fragment,
      file: resolve(file),
      rescuer,
      epochs: arg("epochs") ? Number(arg("epochs")) : undefined,
      onStep: (s) => console.error(`✓ ${s}`),
    });
    console.log(JSON.stringify(r, null, 2));
  } catch (e) {
    if (e instanceof RestoreFailure) {
      console.error(JSON.stringify(e.body, null, 2));
      process.exit(1);
    }
    throw e;
  }
}

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
