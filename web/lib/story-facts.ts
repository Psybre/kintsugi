// Public, verifiable facts of shard 07's first rescue (Sat 12/12). Every value links to a public explorer.
import { arcAddressUrl, arcTxUrl, suiObjectUrl } from "@kintsugi/shared";

import { deployment } from "@/lib/deployment";
import { blobUrl, manifest } from "@/lib/manifest-data";

const shard = manifest.fragments.find(({ id }) => id === 7) ?? manifest.fragments[0]!;
const storage = manifest.network;

export const story = {
  shardId: shard.id,
  slug: shard.slug,
  blobId: shard.originalBlobId,
  blobUrl: blobUrl(shard.originalBlobId),
  originalObject: shard.originalObjectId,
  originalObjectUrl: suiObjectUrl(storage, shard.originalObjectId),
  restoredObject: "0x55d28f3d1f210def0fc310e63ceae3bc21bc325b3d370560b31e4ba0a3d5b410",
  restoredObjectUrl: suiObjectUrl(storage, "0x55d28f3d1f210def0fc310e63ceae3bc21bc325b3d370560b31e4ba0a3d5b410"),
  publicationId: manifest.publicationId,
  entryId: shard.entryId,
  releaseTx: "0xaedeb5a419a76db98cbc1d2a9ca80401661c84f5b4c24f73bef01719f12c2733" as const,
  releaseTxUrl: arcTxUrl("testnet", "0xaedeb5a419a76db98cbc1d2a9ca80401661c84f5b4c24f73bef01719f12c2733"),
  rescuer: "0xb3Dd29Bf151Bf2388D3D89d22d72366a4dED1755",
  rescuerUrl: arcAddressUrl("testnet", "0xb3Dd29Bf151Bf2388D3D89d22d72366a4dED1755"),
  contract: deployment.rescue,
  contractUrl: arcAddressUrl("testnet", deployment.rescue),
  paid: "2.00",
  patrons: 2,
  certifiedEpoch: 45,
  endEpoch: 47,
  storageNetwork: storage,
  repoUrl: "https://github.com/Psybre/kintsugi",
};

export const short = (value: string, head = 6, tail = 4) =>
  value.length > head + tail + 1 ? `${value.slice(0, head)}…${value.slice(-tail)}` : value;
