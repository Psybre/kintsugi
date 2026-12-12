# Kintsugi

> Walrus forgets. People remember. Arc pays the ones who remembered.

Kintsugi is a mortal digital artwork split into twelve shards and stored on Walrus through Morse. Each shard has a real storage lease and can disappear when its epochs end. Patrons pledge USDC on Arc to rescue a piece. Anyone who kept the exact bytes can return it: the content-derived blob ID proves it is the original, Morse records the repair as a new revision, and the Arc contract pays the rescuer. The interface draws that repair as a gold seam.

The current demo uses shard 07 on Walrus, Morse, and Sui mainnet, with pledges and payouts on Arc testnet. The twelve-shard testnet seed is pending.

## Verify it in two minutes without a wallet

The public testnet identifiers are added by the seed and deployment scripts. Once deployed, a judge can verify the work without trusting this interface:

1. Open the public artwork and select a gold seam.
2. Follow its Walrus link and compare the restored blob ID with the original blob ID.
3. Open the Sui object and confirm that the restored storage object differs from the original: same content, new storage.
4. Open the Morse entry and inspect revision `0` plus the restoration revision.
5. Open the `Mended` transaction on [Arcscan](https://testnet.arcscan.app) and verify the rescuer, USDC amount, and matching `bytes32` blob ID.

Public references for the demo:

- Public app: pending production deployment
- [Rescue contract on Arc testnet](https://testnet.arcscan.app/address/0xa6A6A1608f53cf15091C4b23B6777E70D70f4E46)
- Morse mainnet publication `0x4c5a11ea2b3a1c4122cd1786e68069c5e5759827441593d6be45c2f5f2e9af6e`, collection `shards`, entry `0` (shard 07)
- [Shard 07 blob on Walrus mainnet](https://aggregator.walrus-mainnet.walrus.space/v1/blobs/aDIt_lAeQMZlFyPEVkwAaM-qk74ycmsMILiGZG5zwyg)
- [Shard 07 storage object on Suiscan](https://suiscan.xyz/mainnet/object/0x7402604759468c64bd86ed834bac60b0974e2739376a10723ea856abf2696f12)

## How it works

![Kintsugi architecture](docs/diagram.svg)

The three networks are not interchangeable:

- **Walrus makes mortality real.** Its leased storage gives every shard a public end epoch. The blob ID is derived from the bytes, so returning the same shard reproduces the same identity.
- **Morse preserves the story.** Revision `0` remains visible when a restoration adds revision `1`, `2`, or later. Without it there is storage, but no legible repair history.
- **Arc gives the seam weight.** Patrons fund a per-shard USDC pool. The contract releases it once to the rescuer only when the verifier submits the registered blob ID.

The browser reads Walrus, Sui, and Arc directly. In-app Morse revision checks use the restorer's read-only proxy when available. Judges can also inspect the Morse publication directly. The local restorer validates the wallet signature, compares the blob ID, publishes the revision, confirms certification and readback, and calls `release`.

## Run locally

Requirements: Node.js 20 or newer, pnpm, Foundry, Sui CLI, Walrus CLI, and Morse CLI.

```bash
pnpm install
cp .env.example .env
pnpm --filter @kintsugi/art generate
pnpm seed
pnpm restorer
pnpm web
```

The web app runs on `http://localhost:3000`; the local restorer defaults to `http://localhost:8787`. Populate `.env` with the public RPC, aggregator, deployment, and publication values. Verifier and storage keys stay local and are never exposed to the browser or Vercel.

Useful package checks:

```bash
pnpm --filter @kintsugi/art typecheck
pnpm --filter @kintsugi/web typecheck
pnpm --filter @kintsugi/web build
```

## Trust model

This MVP is deliberately not trustless. A configured verifier decides that a shard is broken, confirms the Morse/Walrus restoration, and calls the Arc contract. The contract independently enforces the important content invariant—the restored `bytes32` blob ID must equal the registered original—and pays the pool only once per funded cycle. Anyone can audit the resulting Walrus object, Morse revision, and Arc event.

## Limitations

- Aggregators may briefly serve cached bytes after an object expires or is deleted. The interface shows the on-chain Sui object state alongside the aggregator response; on-chain expiry wins.
- Testnet RPCs, faucets, objects, and deployments can reset. The deterministic generator and seed scripts recreate the work from source.
- Restoration needs the local verifier because it runs the Walrus and Morse CLIs and holds their keys. The public app still renders and verifies seams without those keys.
- Storage costs are paid by the backend in WAL/SUI. USDC rewards the person who preserved the piece; it does not purchase storage.

## Prior art

Kintsugi acknowledges artworks whose survival changes through participation—Plantoid, Hot Potato, and Entropy—and the long visual tradition of kintsugi itself. This implementation uses Walrus lease expiry as the material, a content-derived blob ID as the authenticity test, Morse revisions as the repair history, and an Arc USDC pool as the gold.

## Repository map

- `art/` — deterministic vessel, Voronoi shard, and forged-piece generator
- `web/` — public artwork, wallet pledge, shard return, history, and seam verification
- `contracts/` — Arc rescue pool and blob-ID gate
- `shared/` — strict types, manifest validation, network definitions, and ABI
- `restorer/` — local Walrus/Morse verification and Arc release service
- `scripts/` — seed, deployment, healthcheck, break/reset, and end-to-end tooling
