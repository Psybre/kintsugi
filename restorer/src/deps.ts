import * as walrus from "./walrus";
import * as morse from "./morse";
import * as arc from "./arc";
import type { Deps } from "./verify";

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
