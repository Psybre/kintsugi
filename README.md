# Kintsugi

> Walrus forgets. People remember. Arc pays the ones who remembered.

Kintsugi is a vessel drawn in code, cut into twelve shards, and stored on Walrus through Morse. A shard is not a picture of damage. It is a file with a lease. When that lease ends, or when its owner deletes the blob, the piece is gone from public storage. Anyone who kept the exact bytes can bring it back. The blob ID is derived from the content, so the same bytes are the same identity, and a file from another vessel is rejected. Morse keeps the original publication and appends the repair as a new revision. Patrons pledge USDC on Arc. The contract pays that pool to the rescuer only when the restored blob ID matches the one registered for that shard. The interface draws the repair as a gold seam.

The gold is the payout, not a hiding of the crack. USDC does not buy storage. Storage is paid, separately and cheaply, in WAL and SUI. That split is the point: memory is a public good people fund, and authenticity does not depend on trusting the person who uploads.

## What is live

One shard of the twelve is on mainnet storage. Pledges and the payout are on the Arc testnet contract. The other eleven shards exist as deterministic files in the repository. They were not uploaded, because Walrus testnet stopped accepting stores during a stuck epoch change. Inventing a full vessel on a network that would not take the bytes would have been a picture of the idea, not the idea.

Shard 07 was published, deleted, and restored on 12 December 2026.

| | |
|---|---|
| Public app | https://kintsugi-iota-three.vercel.app |
| Blob ID, before and after | [`aDIt_lAeQMZlFyPEVkwAaM-qk74ycmsMILiGZG5zwyg`](https://aggregator.walrus-mainnet.walrus.space/v1/blobs/aDIt_lAeQMZlFyPEVkwAaM-qk74ycmsMILiGZG5zwyg) |
| Original storage object, deleted | [`0x7402…6f12`](https://suiscan.xyz/mainnet/object/0x7402604759468c64bd86ed834bac60b0974e2739376a10723ea856abf2696f12) |
| Restored storage object | [`0x55d2…b410`](https://suiscan.xyz/mainnet/object/0x55d28f3d1f210def0fc310e63ceae3bc21bc325b3d370560b31e4ba0a3d5b410) |
| Morse | publication [`0x4c5a11ea…af6e`](https://suiscan.xyz/mainnet/object/0x4c5a11ea2b3a1c4122cd1786e68069c5e5759827441593d6be45c2f5f2e9af6e), collection `shards`, entry `0`, revision `1` |
| Arc contract | [`0xa6A6A1608f53cf15091C4b23B6777E70D70f4E46`](https://testnet.arcscan.app/address/0xa6A6A1608f53cf15091C4b23B6777E70D70f4E46) |
| Two pledges, 1 USDC each | [`0x15ac63f9…`](https://testnet.arcscan.app/tx/0x15ac63f9a21e1cb667419a4e9e6e30f440a1a37fcc87c411b11f1217f11e79dd), [`0x75479c8a…`](https://testnet.arcscan.app/tx/0x75479c8a10d3f9a7e7cf8ea200547175d8ffe5897fae3596771ce2ad0a160410) |
| Payout, 2 USDC, cycle 1 | [`0xaedeb5a4…`](https://testnet.arcscan.app/tx/0xaedeb5a419a76db98cbc1d2a9ca80401661c84f5b4c24f73bef01719f12c2733) |

A file from another vessel, generated with a different seed, was refused before any new blob was stored. The contract then paid only because the returned blob ID matched the registered one. The pool is 0. `restorations` for shard 07 is 1. The restored object is certified in Walrus epoch 45 and leased through epoch 47.

## Verify it in two minutes, without a wallet

1. Open the [public app](https://kintsugi-iota-three.vercel.app), select shard 07, and open **Verify gold seam**.
2. Walrus should show the same blob ID and a different Sui object. The original object is deleted. That deletion is the break. The new object is the repair.
3. Open the [aggregator URL](https://aggregator.walrus-mainnet.walrus.space/v1/blobs/aDIt_lAeQMZlFyPEVkwAaM-qk74ycmsMILiGZG5zwyg) and the [restored object on Suiscan](https://suiscan.xyz/mainnet/object/0x55d28f3d1f210def0fc310e63ceae3bc21bc325b3d370560b31e4ba0a3d5b410). Same content, new storage.
4. Open the [Mended transaction](https://testnet.arcscan.app/tx/0xaedeb5a419a76db98cbc1d2a9ca80401661c84f5b4c24f73bef01719f12c2733). The event carries the rescuer, 2 USDC, two patrons, cycle 1, and the same blob ID.
5. Read Morse directly: publication `0x4c5a11ea2b3a1c4122cd1786e68069c5e5759827441593d6be45c2f5f2e9af6e`, entry `0`. Revision 0 still points at the deleted object. Revision 1 points at the restored one. The public site marks Morse as not available, on purpose. The restorer that speaks to the Morse CLI holds keys and is not deployed. The publication itself is the check.

The browser reads Walrus, Sui, and Arc itself. It does not ask the operator's server whether the seam is real.

## Why these three, and not one

![Kintsugi architecture](docs/diagram.svg)

Each network supplies a property the other two do not have.

- **Walrus makes the loss real.** Storage is a lease with a public end epoch. The blob ID is a function of the bytes. Returning the shard does not require an oracle to say "this looks like the original." A different file produces a different ID, and the contract will not pay.
- **Morse makes the repair legible.** Revision 0 remains after revision 1 is published. Without that, a deleted blob and a new blob are two unrelated files. With it, the vessel has a history: seeded, broken, restored.
- **Arc makes the repair matter.** A per-shard USDC pool is funded by anyone and released once per cycle, and only to the registered blob ID. Without it there is a restored file and no reason for a stranger to have kept the copy.

Remove Walrus and nothing verifiably breaks, and nothing proves the bytes. Remove Morse and the new object has no public lineage back to the original entry. Remove Arc and the seam is decoration: nobody was paid for remembering.

## What the contract actually guarantees

`KintsugiRescue` holds a USDC pool per shard. `fund` adds to it. `release` sends the whole pool to the rescuer and reverts unless the submitted blob ID equals the one stored at registration. A second release in the same cycle reverts because the pool is empty. The owner can sweep tokens sent to the contract by mistake. The owner cannot change a registered blob ID.

The verifier is the part that is still trusted. Someone with the verifier key decides that the shard was broken, that Morse accepted the revision, and that the new Walrus object is certified, and then calls `release`. The contract does not re-check Walrus. That limit is deliberate in this version and is the first thing a next version should remove. The content check, which is the part a forger would want to skip, is already on-chain.

## How a shard moves

1. The shard PNG is stored on Walrus through a Morse entry. Revision 0 records the blob object.
2. The fragment ID and the blob ID are registered on Arc.
3. Patrons call `approve` and `fund` with USDC (6 decimals).
4. The shard becomes broken when its epoch passes, or when the owning wallet deletes the blob. The interface treats the shard as broken if the aggregator does not serve it, or if the Blob object is deleted, uncertified, or expired. If a cache still returns the bytes, the chain wins.
5. The rescuer submits the original file. The blob ID is computed locally. A mismatch stops the flow before a new store. A match is published as the next Morse revision, certified, read back, and then released on Arc.
6. The page follows the newest `Mended` event to the new object and draws the seam.

## Where this can go

The demo is one completed cycle. The work is built so the cycle can repeat and so the trusted step can shrink.

- **The rest of the vessel.** Shards 08–12 are long-lived pieces. Publishing them turns the single seam into a vessel that can break in places and be repaired in public, one pool at a time.
- **Death by lease, not by delete.** Shard 07 was broken by deleting its blob, because that is the only break that can be shown inside a weekend. The same status rule already treats `end_epoch <= current epoch` as broken. A shard stored for one epoch dies on camera when the epoch changes, with no operator action. That is the piece this demo is a rehearsal for.
- **Anyone can be the rescuer.** The contract pays an address. It does not care who runs the verifier. The next contract should let the rescuer submit the new object themselves, with a proof the shard was broken and the new blob is certified, and drop the operator key from the payment path.
- **Morse in the browser.** The revision list is public. A read-only path that does not hold keys would turn the "not available" line into the same kind of check Walrus and Arc already are.
- **Another cycle on the same shard.** Deleting `0x55d2…b410`, funding the pool again, and restoring the same bytes should publish revision 2 and pay again. The original blob ID does not change. The history does.
- **Arc mainnet,** for one shard, once real USDC is intentionally spent. The storage half of this demo is already on mainnet.

None of that changes the rule: the gold is a payment for returning the original bytes, and the crack stays visible.

## Run locally

Node.js 20 or newer, pnpm, Foundry, the Sui CLI, the Walrus CLI, and the Morse CLI.

```bash
pnpm install
cp .env.example .env
pnpm web
```

The site reads `config/fragments.mainnet.json` and the Arc testnet deployment. It does not need a local restorer to show the vessel, the pool, or the seam. `pnpm restorer` is the local verifier, on port 8787, for a new restoration. It needs `STORAGE_NETWORK=mainnet` and `ARC_NETWORK=testnet`. Verifier and storage keys stay in `.env`. They are not in the repository and they are not in the Vercel project.

`pnpm seed` is the testnet seeder. It refuses to run while `config/fragments.testnet.json` is absent on purpose, and it refuses to upload a second copy of a shard that was already published. Do not point it at shard 07.

## Trust model

The verifier is trusted to decide when a restoration is ready to pay. The contract is not trusted with that judgment, and does not need to be: it enforces the blob ID and pays the pool once. Walrus, Sui, Morse, and Arc can all be read without this website. If the website disappeared, the blob, the two objects, the Morse entry, and the `Mended` transaction would still describe the same repair.

## Limitations

- The public demo is one shard, not twelve. Saying otherwise would be false.
- The break in this cycle was a deletion by the owning wallet, not a lease running out. The lease on the restored object runs through Walrus epoch 47.
- Aggregators can keep serving bytes after a delete. The status rule prefers the object on Sui.
- Arc testnet limits `eth_getLogs`. The app reads the `Mended` event from the tip backward. A public RPC can still rate-limit a careless scan.
- The in-browser Morse check is unavailable on the public deployment. Use the publication.
- Restoration spends a small amount of WAL and SUI. The USDC patrons pledge does not pay that cost.
- Arc mainnet was not deployed.

## Prior art

Plantoid, Hot Potato, and Entropy already let an artwork live or die by what people do. Kintsugi as a visual tradition already treats the crack as part of the object. This project uses a property those works did not have: Walrus storage expires in public, and the blob ID is the file. The repair is a new Morse revision of the same entry. The gold is a USDC pool that moves only if that file comes back.

## Repository

- `art/` — deterministic vessel, Voronoi shards, and the foreign shard used as the forgery
- `web/` — the public vessel, pledge form, history, and seam verification
- `contracts/` — the Arc pool and the blob-ID gate
- `shared/` — manifest schema, blob ID codec, and the browser reads of Walrus, Sui, and Arc
- `restorer/` — local verification, Morse publication, and `release`
- `scripts/` — wallets, deploy, break, and healthcheck
