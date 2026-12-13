<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/kintsugi-logo.png">
    <img alt="Kintsugi" src="docs/brand/kintsugi-logo-on-light.png" width="420">
  </picture>
</p>

# Kintsugi

> **Walrus forgets. People remember. Arc pays the ones who remembered.**

[![ci](https://github.com/Psybre/kintsugi/actions/workflows/ci.yml/badge.svg)](https://github.com/Psybre/kintsugi/actions/workflows/ci.yml)

**Kintsugi is an artwork that can really die, and a repair that nobody can fake.** A vessel is generated in code and cut into twelve shards. Each shard is meant to live as a file on Walrus, published through Morse, with a public date of death (shard 07 is live on mainnet today). When a shard's storage disappears, anyone who kept the exact bytes can bring it back. The blob ID proves the returned file is the original. Morse appends the return as a new revision without erasing the old one. A contract on Arc pays the patrons' USDC pool to the rescuer, and **only** if the returned blob ID equals the one registered for that shard. The repair is drawn in gold.

This is not a mock-up. **Shard 07 was stored on Walrus mainnet, pledged on Arc, deleted, returned, and paid on 12 December 2026.** Every step is a public record linked below, and the web app checks those records from your browser.

**Live app:** https://kintsugi-iota-three.vercel.app · **Video:** https://youtu.be/nL-A9Efu8xg · **Arc contract:** [`0xa6A6…4E46`](https://testnet.arcscan.app/address/0xa6A6A1608f53cf15091C4b23B6777E70D70f4E46)

---

## Contents

1. [Summary for judges](#1-summary-for-judges)
2. [Challenge requirements, point by point](#2-challenge-requirements-point-by-point)
3. [The evidence: one full cycle on chain](#3-the-evidence-one-full-cycle-on-chain)
4. [Verify it in two minutes, without a wallet](#4-verify-it-in-two-minutes-without-a-wallet)
5. [Why this matters](#5-why-this-matters)
6. [How it works](#6-how-it-works)
7. [Why it needs Walrus, Morse and Arc together](#7-why-it-needs-walrus-morse-and-arc-together)
8. [What is implemented](#8-what-is-implemented)
9. [The contract](#9-the-contract)
10. [Engineering quality](#10-engineering-quality)
11. [Trust model](#11-trust-model)
12. [What we promise, and what we do not](#12-what-we-promise-and-what-we-do-not)
13. [Limitations](#13-limitations)
14. [Roadmap](#14-roadmap)
15. [What sets it apart](#15-what-sets-it-apart)
16. [Run it locally](#16-run-it-locally)
17. [Repository map](#17-repository-map)
18. [Prior art](#18-prior-art)

---

## 1. Summary for judges

| Question | Short answer |
|---|---|
| What is it? | A generative artwork in twelve shards. Each shard is designed as a Walrus blob behind a Morse entry; shard 07 is live on mainnet. Shards can die, be returned by whoever kept them, and be repaired in gold paid by patrons in USDC on Arc. |
| What is new? | It uses two Walrus properties as the medium: **storage is a lease with a public end**, and **the blob ID is derived from the content**. Loss is real, and authenticity needs no oracle. |
| Is it working? | Yes. One complete cycle (store → pledge → break → return → pay) ran on Walrus **mainnet** and Morse **mainnet**, with the payout on the Arc **testnet** contract. Links in [§3](#3-the-evidence-one-full-cycle-on-chain). |
| Can I check it without trusting you? | Yes. The verification page reads all three layers directly from the browser: Walrus (aggregator and Sui GraphQL), Morse (the publication object on Sui) and Arc (RPC logs). No wallet, no key, no server of ours. Every check links to a public explorer. |
| How does USDC move on Arc? | Patrons call `fund` to pledge into a per-shard pool. The verifier calls `release`, which pays the whole pool to the rescuer and reverts with `BlobMismatch` unless the returned blob ID equals the registered one. |
| How is content stored on Walrus through Morse? | Each shard is a public Morse entry in a blob-mode collection. A restoration is published as the next revision of the **same** entry; revision 0 is never deleted. |
| What is trusted? | One verifier key decides *when* to call `release`. The content check, which is what a forger would need to beat, is enforced on-chain. See [§11](#11-trust-model). |
| How well is it tested? | **79 automated tests pass**: 22 Foundry tests on the contract (including a fuzz test), 26 on the shared verification library, 31 on the restoration pipeline. CI runs the contract tests, typechecks every package and builds the web app. |

---

## 2. Challenge requirements, point by point

| Requirement | Status | Where to see it |
|---|---|---|
| Move USDC on Arc | ✅ Done | Two pledges of 1 USDC ([`0x15ac…`](https://testnet.arcscan.app/tx/0x15ac63f9a21e1cb667419a4e9e6e30f440a1a37fcc87c411b11f1217f11e79dd), [`0x7547…`](https://testnet.arcscan.app/tx/0x75479c8a10d3f9a7e7cf8ea200547175d8ffe5897fae3596771ce2ad0a160410)) and a 2 USDC payout ([`0xaede…`](https://testnet.arcscan.app/tx/0xaedeb5a419a76db98cbc1d2a9ca80401661c84f5b4c24f73bef01719f12c2733)) on [`KintsugiRescue`](contracts/src/KintsugiRescue.sol) |
| Store content on Walrus through Morse | ✅ Done, on **mainnet** | Morse publication [`0x4c5a…af6e`](https://suiscan.xyz/mainnet/object/0x4c5a11ea2b3a1c4122cd1786e68069c5e5759827441593d6be45c2f5f2e9af6e), collection `shards`, entry `0`, revisions `0` and `1` |
| Make Arc and Walrus work together | ✅ Done | The Arc contract stores each shard's Walrus blob ID and refuses to pay for any other. The app decides "broken" from Walrus and Sui, and draws the seam from the Arc `Mended` event. Neither half works alone ([§7](#7-why-it-needs-walrus-morse-and-arc-together)). |
| Public, verifiable proof | ✅ Done | [§4](#4-verify-it-in-two-minutes-without-a-wallet): no wallet needed |
| Video of 2 minutes or less | ✅ | [youtu.be/nL-A9Efu8xg](https://youtu.be/nL-A9Efu8xg) |
| Mainnet | ◐ Partial, stated plainly | Storage and history are on Walrus and Morse **mainnet**. The reward contract is on **Arc testnet**; Arc mainnet was not deployed, to avoid spending real USDC without approval. |

---

## 3. The evidence: one full cycle on chain

Shard 07 was published, pledged, deleted, returned and paid on **12 December 2026**.

| Step | Network | Public record |
|---|---|---|
| Shard stored, Morse revision 0 | Walrus + Morse mainnet | Blob [`aDIt_lAeQMZlFyPEVkwAaM-qk74ycmsMILiGZG5zwyg`](https://aggregator.walrus-mainnet.walrus.space/v1/blobs/aDIt_lAeQMZlFyPEVkwAaM-qk74ycmsMILiGZG5zwyg) in storage object [`0x7402…6f12`](https://suiscan.xyz/mainnet/object/0x7402604759468c64bd86ed834bac60b0974e2739376a10723ea856abf2696f12) |
| Shard registered with its blob ID | Arc testnet | Contract [`0xa6A6A1608f53cf15091C4b23B6777E70D70f4E46`](https://testnet.arcscan.app/address/0xa6A6A1608f53cf15091C4b23B6777E70D70f4E46), deployed at block 76868046 |
| Patron A pledges 1 USDC | Arc testnet | [`0x15ac63f9…79dd`](https://testnet.arcscan.app/tx/0x15ac63f9a21e1cb667419a4e9e6e30f440a1a37fcc87c411b11f1217f11e79dd) |
| Patron B pledges 1 USDC | Arc testnet | [`0x75479c8a…0410`](https://testnet.arcscan.app/tx/0x75479c8a10d3f9a7e7cf8ea200547175d8ffe5897fae3596771ce2ad0a160410) |
| A forged shard (another vessel, other seed) is rejected | Off chain, before any store | Its blob ID differs, so the pipeline stops with `FOREIGN_SHARD` and publishes nothing |
| The shard breaks: its storage object is deleted | Sui mainnet | [`0x7402…6f12`](https://suiscan.xyz/mainnet/object/0x7402604759468c64bd86ed834bac60b0974e2739376a10723ea856abf2696f12) no longer exists |
| The original bytes are returned, Morse revision 1 | Walrus + Morse mainnet | New storage object [`0x55d2…b410`](https://suiscan.xyz/mainnet/object/0x55d28f3d1f210def0fc310e63ceae3bc21bc325b3d370560b31e4ba0a3d5b410), certified in epoch 45, leased through epoch 47, **same blob ID** |
| The pool is paid to the rescuer | Arc testnet | [`0xaedeb5a4…2733`](https://testnet.arcscan.app/tx/0xaedeb5a419a76db98cbc1d2a9ca80401661c84f5b4c24f73bef01719f12c2733) (block 77010537): `Mended`, cycle 1, 2 USDC to [`0xb3Dd…1755`](https://testnet.arcscan.app/address/0xb3Dd29Bf151Bf2388D3D89d22d72366a4dED1755), 2 patrons, blob ID `0x68322dfe…c328` |

After the cycle the pool for shard 07 is 0 and `restorations(7)` is 1. The same content now lives in new storage. That sentence, **"same content, new storage"**, is the whole proof, and every part of it can be checked independently.

---

## 4. Verify it in two minutes, without a wallet

1. Open the [live app](https://kintsugi-iota-three.vercel.app/verify/7). It reads the chain in your browser and shows **Same blob ID ✓** and **Different object ID ✓**, followed by the Walrus, Morse and Arc checks.
2. Open the [blob on the Walrus mainnet aggregator](https://aggregator.walrus-mainnet.walrus.space/v1/blobs/aDIt_lAeQMZlFyPEVkwAaM-qk74ycmsMILiGZG5zwyg). The shard's PNG is served.
3. Open the [original storage object](https://suiscan.xyz/mainnet/object/0x7402604759468c64bd86ed834bac60b0974e2739376a10723ea856abf2696f12): it is deleted. That is the break. Open the [restored object](https://suiscan.xyz/mainnet/object/0x55d28f3d1f210def0fc310e63ceae3bc21bc325b3d370560b31e4ba0a3d5b410): it is certified. That is the repair.
4. Open the [payout transaction](https://testnet.arcscan.app/tx/0xaedeb5a419a76db98cbc1d2a9ca80401661c84f5b4c24f73bef01719f12c2733). The `Mended` event carries the rescuer, the amount, the patron count, the cycle and the **same blob ID** in bytes32 form.
5. Read Morse directly: publication `0x4c5a11ea2b3a1c4122cd1786e68069c5e5759827441593d6be45c2f5f2e9af6e`, entry `0`. Revision 0 points to the deleted object, revision 1 to the restored one.

> The public site reads Morse in the browser, from the publication object on Sui, with no verifier and no key. Revision 0 and revision 1 are dynamic fields of the `shards` collection. If Sui cannot be reached, that check says "not available" instead of failing the repair.

To reproduce the blob ID yourself: `walrus --context mainnet blob-id art/out/shards/shard-07.png` returns `aDIt_lAeQMZlFyPEVkwAaM-qk74ycmsMILiGZG5zwyg`. The art generator is deterministic (`pnpm --filter art generate` produces byte-identical files; SHA-256 of `shard-07.png` is `e2230453…7eff99`).

---

## 5. Why this matters

**For Walrus.** Most storage projects hide expiry. Kintsugi makes it the subject. It shows, in a way anyone understands in seconds, that Walrus storage is a lease with an end, and that a blob ID is a fingerprint, not a filename. It is also a working pattern for a real problem: **content that a community wants to keep alive can be re-hosted by anyone who kept a copy, with cryptographic proof that nothing was altered.**

**For Morse.** It uses revisions as history rather than as edits. A repair is a new revision of the same entry, and the original revision remains. That turns "a deleted file and a new file" into one object with a visible scar: seeded, broken, restored.

**For Arc.** It gives USDC a job that is neither a tip nor a payment for storage: **a bounty for memory.** Patrons fund a public good; the contract pays a stranger for an act of care, and only if the content is authentic. Gas and value are both USDC, so a pledge of 1 USDC is a meaningful, understandable action.

**Beyond this artwork.** The mechanism does not care what the bytes are. The same pattern fits music stored as stems, films stored as reels, community archives, datasets and books stored by chapter: anything with a content address can be mended, with a public record of who brought it back and who paid for it. These are future work and are labelled as such on the site.

---

## 6. How it works

![Kintsugi architecture](docs/diagram.svg)

### Life of a shard

1. **Store.** The shard PNG is published to Walrus through a Morse entry. Revision 0 records the blob object.
2. **Register.** The shard's blob ID, converted to bytes32 (Sui stores it as a little-endian u256; the codec is tested against real pairs), is registered on Arc.
3. **Pledge.** Patrons `approve` and `fund` USDC (6 decimals) into the shard's pool.
4. **Break.** The shard is broken when its Walrus lease ends or its storage object is deleted. The app treats a shard as broken if the aggregator does not serve it **or** the Blob object on Sui is deleted, uncertified or expired. If a cache still serves the bytes, the chain wins.
5. **Return.** A rescuer signs a message (EIP-191, single-use nonce) and uploads the file. The blob ID is computed locally **before anything is stored**. A mismatch stops with `FOREIGN_SHARD`.
6. **Repair.** A match is published as the next Morse revision, its certification is checked, the bytes are read back, and `release` is sent on Arc.
7. **Gold.** The app follows the newest `Mended` event to the new storage object and draws the seam. Its weight comes from the reward.

### Restoration sequence

```mermaid
sequenceDiagram
    autonumber
    actor R as Rescuer
    participant V as Verifier (restorer)
    participant W as Walrus
    participant M as Morse
    participant A as Arc (KintsugiRescue)
    R->>V: signed request + file
    V->>V: compute blob ID locally
    alt blob ID ≠ registered
        V-->>R: FOREIGN_SHARD (nothing stored)
    else blob ID matches
        V->>W: is the shard really broken?
        V->>M: publish revision n+1 of the same entry
        M->>W: store bytes (new Blob object, same blob ID)
        V->>W: certified? read back bytes
        V->>A: release(fragment, rescuer, blobId, revision, objectId)
        A->>A: require blobId == original, pool > 0
        A-->>R: whole pool in USDC
        A-->>V: Mended event
    end
```

If Arc fails after Morse succeeded, the restorer records the pending payout and retries **only** Arc. It never publishes a second copy, and it will not pay a different rescuer for that revision. Both behaviours are covered by tests.

---

## 7. Why it needs Walrus, Morse and Arc together

| Remove… | …and this stops working |
|---|---|
| **Walrus** | Nothing can really die, and nothing proves the returned bytes are the original. The blob ID is the authenticity check. |
| **Morse** | The repair has no public lineage. A deleted blob and a new blob would be two unrelated files. Revision 0 → revision 1 is the scar. |
| **Arc** | No one funds the rescue and no one is paid for remembering. The gold would be decoration. |

The contract stores a **Walrus** identifier and pays in **USDC on Arc**. The app derives life and death from **Walrus and Sui** and the gold from **Arc**. The history lives in **Morse**. Each layer contributes something the other two cannot.

---

## 8. What is implemented

### Artwork (`art/`)
- Deterministic generator: a stoneware bowl rendered in code, split into **12 Voronoi shards** clipped to the silhouette, plus a **foreign shard** from another seed used as the forgery. Re-running it produces byte-identical PNGs, which is what makes blob IDs reproducible.

### Smart contract (`contracts/`)
- `KintsugiRescue.sol` (Solidity 0.8.24, OpenZeppelin `Ownable`, `SafeERC20`, `ReentrancyGuard`): per-shard pools, blob-ID-gated `release`, cycles, events, owner `sweep`. Details in [§9](#9-the-contract).
- Foundry deploy and registration scripts, with a fragment filter for single-shard deployments.

### Shared library (`shared/`, used by the browser and the verifier)
- Blob ID codec: base64url ↔ bytes32 ↔ Sui u256 (little-endian), tested against real Walrus pairs.
- Manifest schema (zod) and network definitions for Arc testnet and mainnet.
- `readFragmentStates`: live state of every shard from the aggregator, Sui GraphQL and Arc logs, with the "chain wins over cache" rule. It follows the newest restored object.
- `verifyFragment`: the full three-layer verification report rendered by the app.
- `suiMorseReader`: key-less Morse reads in the browser. It finds the collection table in the publication object and reads each entry as a dynamic field, returning every revision with its Blob object and author.
- Arc log reading built for real RPC limits: ranges under 10,000 blocks, retries with exponential backoff and jitter on HTTP 429, and a tip-first search for the latest `Mended` event. A failed read is reported as **"not available"**, never as "broken".

### Verifier (`restorer/`)
- CLI (`pnpm kintsugi restore …`) and HTTP API (`/health`, `/state`, `/epoch`, `/restore`, `/break/:id` behind an admin token), 5 MB upload limit, CORS allow-list, logs without secrets.
- Walrus and Morse adapters around the official CLIs (`--json`, timeouts, typed errors). Storage and reward networks are configured separately (`STORAGE_NETWORK=mainnet`, `ARC_NETWORK=testnet`), and `release` refuses Arc mainnet unless it is explicitly approved.
- Restoration pipeline with explicit outcomes: `FOREIGN_SHARD`, `NOT_BROKEN`, `MORSE_FAILED`, `NOT_CERTIFIED`, `READBACK_MISMATCH`, `ARC_FAILED`.
- Idempotency: Arc-only retry from chain state after a restart, no double publish, no payout to a different rescuer.
- Rescuer signature: EIP-191 message bound to the fragment and a single-use nonce.
- `doctor`: a read-only pre-flight that checks binaries, epoch, keys and gas, blob IDs against the frozen art, Arc registration and aggregator health, without sending anything.

### Web app (`web/`, Next.js 15, React 19, wagmi/viem, RainbowKit)
- **Landing page:** the vessel assembles and shard 07's seam is drawn. A scroll-driven story replays the real rescue in five acts: stored, pledged, forgotten, returned, mended. The shard cracks along a fixed fracture, the forged piece is rejected in red, and the cracks fill with gold along the shard's exact outline. Then come the three layers, a ledger of the six public records, future work and an honest list of limits.
- **Gallery:** the full vessel with live state per shard, a legend, and a detail card with the timeline and actions.
- **Shard page:** sponsor with USDC (approve + fund, network switch, gas check) and return a shard (sign, upload, step-by-step progress).
- **Verification page:** the three-layer proof, read live in the browser, with explorer links.
- **History:** each shard's timeline, rebuilt from storage and Arc events.
- Accessible by design: keyboard-focusable shards, reduced-motion support, semantic markup. Fonts are open-licensed and all art is generated.

### Operations (`scripts/`, CI)
- Wallet generation, funding, seeding with safety checks (it refuses to upload a shard twice), registration, break and health checks.
- GitHub Actions CI: `forge test`, typecheck of every package, production build of the web app.

---

## 9. The contract

[`contracts/src/KintsugiRescue.sol`](contracts/src/KintsugiRescue.sol), deployed on Arc testnet at [`0xa6A6A1608f53cf15091C4b23B6777E70D70f4E46`](https://testnet.arcscan.app/address/0xa6A6A1608f53cf15091C4b23B6777E70D70f4E46).

| Function | Who | What it guarantees |
|---|---|---|
| `registerFragment(id, blobId)` | owner | Stores the original blob ID once. It cannot be changed afterwards (`AlreadyRegistered`), and zero is rejected. |
| `fund(id, amount)` | anyone | Adds USDC to the shard's pool and counts the patron. It credits only the amount actually received. |
| `release(id, rescuer, restoredBlobId, morseRevision, suiObjectId)` | verifier | Reverts with `BlobMismatch` unless `restoredBlobId` equals the registered original. Pays the **whole** pool once, resets it, increments the cycle and emits `Mended`. A second release in the same cycle reverts with `EmptyPool`. |
| `setVerifier(v)` | owner | Rotates the verifier key (`VerifierChanged`). |
| `sweep(id, to)` | owner | Recovers a pool, for example tokens sent by mistake (`Swept`). |

Events: `FragmentRegistered`, `Funded(fragmentId, patron, amount, newPool)`, `Mended(fragmentId, cycle, rescuer, amount, blobId, morseRevision, suiObjectId, patrons)`, `VerifierChanged`, `Swept`.

The `Mended` event deliberately records the Morse revision and the new Sui object ID, so a single Arc log points to the Walrus storage and the Morse history of the same repair.

---

## 10. Engineering quality

| Area | What was done |
|---|---|
| **Tests** | **79 passing.** The contract has 22 Foundry tests: registration, funding, release, wrong blob, wrong caller, empty pool, double release, second cycle, zero addresses, sweep, verifier rotation and a fuzz test that the payout equals the pool. `shared` has 26: blob ID codec against real pairs, state rules, verification report, log retries, and the key-less Morse reader against real GraphQL responses. `restorer` has 31: the happy path, foreign shard, not broken, readback mismatch, Arc failure, Arc-only retry, no second publish, no payout to another rescuer, and parsing of real `walrus` 1.62 output kept as fixtures. |
| **CI** | Every push runs contract tests, typechecks all packages and builds the web app. |
| **Real-network hardening** | Issues found on live networks were turned into code and tests: Arc RPC 429s and the 10k-block log limit, `blob-status` output without an end epoch, a deprecated Sui JSON-RPC (replaced by GraphQL), aggregator caches that outlive a delete. |
| **Fail honestly** | A source that cannot be read becomes "not available", never a false ✓ or a false "broken". |
| **Safety rails** | The verifier will not touch Arc mainnet without explicit approval, will not re-publish a revision that is waiting for payment, and the seeder will not upload a mortal shard twice. |
| **Secrets** | Keys live only in a git-ignored `.env`. The public site receives only `NEXT_PUBLIC_*` values. Verifier and storage keys never reach the deployment. |
| **Reproducibility** | The art is deterministic, and the frozen SHA-256 of every shard is recorded in the repository. |

---

## 11. Trust model

- **Enforced on-chain:** the returned content must be the original. `release` compares blob IDs and reverts on mismatch. A registered blob ID cannot be edited. Each cycle pays once.
- **Trusted in this version:** the verifier key decides *when* a restoration is complete (the shard was broken, Morse accepted the revision, the new blob is certified) and calls `release`. The contract does not read Walrus itself.
- **Independent of this website:** Walrus, Sui, Morse and Arc can all be read without the app. If the site disappeared, the blob, the deleted and restored objects, the Morse entry and the `Mended` transaction would still describe the same repair.

Removing the verifier from the payment path is the first item on the roadmap.

---

## 12. What we promise, and what we do not

**We promise**
- A rescuer is paid only for the original bytes. Any other file is refused before storage and would revert on-chain.
- The history is never rewritten. Revision 0 stays; repairs are appended.
- Every claim in this README and on the site links to a public record.
- Nothing shown as on-chain is simulated. The death of shard 07 deleted a real mainnet storage object.

**We do not claim**
- That the system is trustless today. One verifier key triggers payouts.
- That all twelve shards are live. One is.
- That USDC pays for storage. It does not: storage is paid in WAL and SUI, and the USDC is a reward for memory.
- That the reward contract runs on Arc mainnet. It runs on Arc testnet.

---

## 13. Limitations

- **One live shard out of twelve.** Walrus testnet was stuck in an epoch change (epoch 609) for the whole weekend and refused every store. Rather than show a full vessel on a network that would not take the bytes, the project moved storage to mainnet and published one shard there. The other eleven are deterministic files in the repository and are drawn, not stored. The site says so.
- **The break was a deletion, not a lease running out.** Walrus mainnet epochs last two weeks, so a natural death could not happen inside the challenge. The status rule already treats an expired lease as broken.
- **Aggregators can keep serving bytes after a delete.** The app trusts the Sui object over the cache.
- **Morse is read in the browser** from Sui GraphQL, the same way Walrus blob objects are. No key and no verifier are required. If that read fails, the check says "not available".
- **Arc testnet RPC limits** log queries. The app retries and searches from the tip, and a public RPC can still rate-limit heavy use.

---

## 14. Roadmap

Ordered by impact.

1. **Remove the trusted verifier from payments.** Let the rescuer submit the new storage object, with on-chain evidence that the old one is gone and the new one is certified. Arc's contract already gates on the blob ID; the next step is gating on the storage proof.
2. **The full vessel.** Publish the remaining eleven shards with staggered leases, so the artwork breaks in several places and is repaired in public, one pool at a time.
3. **Death by time.** Shards stored for a single epoch that die when the epoch changes, with no operator action.
4. **Repeated cycles.** Break and restore the same shard again: revision 2, cycle 2, a second seam. The contract already supports it (tested).
5. **Arc mainnet** for the reward contract.
6. **Other media.** Music as stems, film as reels, archives, books by chapter: the same contract and pipeline with a different renderer.

---

## 15. What sets it apart

- **It uses what is unique about Walrus.** Expiring leases and content-derived IDs are not incidental here; they are the artwork. Without Walrus the idea does not exist.
- **Arc and Walrus are coupled in the contract itself.** The Arc contract stores a Walrus identifier and refuses to move USDC for any other. That is integration at the level of guarantees, not a payment button next to an upload.
- **It really happened, on mainnet storage.** A real mainnet object was deleted, the original bytes came back with the same blob ID, a new Morse revision was appended and a contract paid the rescuer. Nine public records prove it.
- **Anyone can verify all three layers in two minutes,** in a browser, without a wallet and without trusting our server: Walrus, Morse and Arc are each read from public nodes.
- **It is engineered, not staged.** 79 tests, CI, explicit failure modes, idempotent recovery, real-RPC hardening and a contract that fails closed.
- **It is honest.** The trust model, the testnet/mainnet split and the single live shard are stated up front. Nothing is exaggerated, so everything that is claimed can be believed.
- **It is memorable.** A broken bowl repaired in gold explains decentralized storage, content addressing and on-chain rewards in one image, and gives USDC a new role: paying people for remembering.

---

## 16. Run it locally

Requirements: Node.js 20+, pnpm, Foundry. For restorations you also need the Sui, Walrus and Morse CLIs.

```bash
pnpm install
cp .env.example .env      # public values are enough for the web app
pnpm web                  # http://localhost:3000
```

The web app reads `config/fragments.mainnet.json` and the Arc testnet deployment. It needs no local server to show the vessel, the pools, the history or the verification.

```bash
# tests
cd contracts && forge test                    # 22 contract tests
pnpm --filter shared test                     # shared library
pnpm --filter restorer test                   # restoration pipeline

# read-only pre-flight of the live setup (sends nothing)
STORAGE_NETWORK=mainnet ARC_NETWORK=testnet pnpm doctor

# local verifier (needs keys in .env), port 8787
STORAGE_NETWORK=mainnet ARC_NETWORK=testnet pnpm restorer
```

The CLI equivalent of a return is `pnpm kintsugi restore --id <n> --file <png> --rescuer <0x…>`. Pointing it at `art/out/foreign-shard.png` shows the forgery being rejected before anything is stored.

---

## 17. Repository map

| Path | Contents |
|---|---|
| `art/` | Deterministic vessel generator, the twelve shards, the foreign shard and their polygons |
| `contracts/` | `KintsugiRescue.sol`, Foundry tests, deploy and registration scripts |
| `shared/` | Blob ID codec, ABI, networks, manifest schema, live state and verification read in the browser |
| `restorer/` | Verifier CLI and HTTP API, Walrus and Morse adapters, Arc release, signatures, pre-flight |
| `web/` | Landing page, gallery, shard, verification and history pages |
| `scripts/` | Wallets, funding, seeding, registration, break and health checks |
| `config/` | Generated deployment and manifest files, no secrets |
| `docs/` | Architecture diagram and mainnet notes |

---

## 18. Prior art

Plantoid, Hot Potato and Entropy let artworks live or die by what people do. Kintsugi as a craft treats the crack as part of the object's history. This project adds what those works did not have: storage that expires in public, a file whose identity is its content, a revision history that keeps the scar, and a stablecoin pool that moves only when the original comes back.

Built by Esteban ([@Psybre](https://github.com/Psybre)) in Costa Rica for the Arc + Walrus Challenge.
