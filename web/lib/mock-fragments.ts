import polygonData from "@/public/art/polygons.json";

const mockFragments = polygonData.fragments.map((fragment, index) => ({
  id: fragment.id,
  slug: fragment.slug,
  entryId: index,
  originalBlobId: "A".repeat(43),
  originalBlobIdHex: `0x${"0".repeat(64)}`,
  originalObjectId: `0x${fragment.id.toString(16).padStart(64, "0")}`,
  sha256: "0".repeat(64),
  epochsAtSeed: fragment.id <= 6 ? 1 : 5,
  mortal: fragment.id <= 6,
  endEpoch: fragment.id <= 6 ? 212 : 216,
  polygon: fragment.polygon,
  bbox: fragment.bbox,
  file: fragment.file,
}));

export default {
  work: "Kintsugi #1",
  network: "testnet",
  canvas: polygonData.canvas,
  publicationId: "mock",
  collections: { shards: "mock", meta: "mock" },
  manifestEntryId: 0,
  fragments: mockFragments,
};
