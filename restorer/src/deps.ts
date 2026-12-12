import * as walrus from "./walrus";
import * as morse from "./morse";
import * as arc from "./arc";
import { getBlobObject, SUI_GRAPHQL } from "@kintsugi/shared";
import { storageNetwork } from "./net";
import { filePendingStore } from "./pending";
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
  // Certification and storage.end_epoch come from the Blob object: `walrus blob-status` has no end epoch.
  blobObject: (id) => getBlobObject(process.env.SUI_GRAPHQL_URL || SUI_GRAPHQL[storageNetwork()], id),
  latestMended: arc.latestMended,
  pending: filePendingStore(),
};
