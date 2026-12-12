import { z } from "zod";

const hex32 = z.string().regex(/^0x[0-9a-fA-F]{64}$/);

export const fragmentSchema = z.object({
  id: z.number().int().positive(),
  slug: z.string(),
  entryId: z.union([z.number().int().nonnegative(), z.string()]),
  originalBlobId: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  originalBlobIdHex: hex32,
  originalObjectId: z.string().regex(/^0x[0-9a-fA-F]+$/),
  sha256: z.string().regex(/^[0-9a-fA-F]{64}$/),
  epochsAtSeed: z.number().int().positive(),
  mortal: z.boolean(),
  endEpoch: z.number().int().optional(),
  polygon: z.array(z.tuple([z.number(), z.number()])).optional(),
  bbox: z.object({ x: z.number(), y: z.number(), w: z.number(), h: z.number() }).optional(),
  file: z.string().optional(),
});

export const manifestSchema = z.object({
  work: z.string(),
  network: z.enum(["testnet", "mainnet"]),
  canvas: z.object({ width: z.number(), height: z.number() }),
  publicationId: z.string(),
  collections: z.object({ shards: z.string(), meta: z.string() }),
  manifestEntryId: z.union([z.number().int().nonnegative(), z.string()]),
  fragments: z.array(fragmentSchema).min(1),
});

export const deploymentSchema = z.object({
  rescue: z.string().regex(/^0x[0-9a-fA-F]{40}$/),
  usdc: z.string().regex(/^0x[0-9a-fA-F]{40}$/),
  verifier: z.string().regex(/^0x[0-9a-fA-F]{40}$/),
  deployer: z.string().regex(/^0x[0-9a-fA-F]{40}$/),
  chainId: z.number().int(),
  blockNumber: z.number().int().nonnegative(),
});

export type Fragment = z.infer<typeof fragmentSchema>;
export type Manifest = z.infer<typeof manifestSchema>;
export type Deployment = z.infer<typeof deploymentSchema>;

export const parseManifest = (json: unknown): Manifest => manifestSchema.parse(json);
export const parseDeployment = (json: unknown): Deployment => deploymentSchema.parse(json);
