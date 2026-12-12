# Kintsugi — Project Plan

> **Walrus forgets. People remember. Arc pays the ones who remembered.**

Project for the **Arc + Walrus Challenge** (Canteen).
Sole author: **Esteban** (GitHub: `Psybre`). Repo: `github.com/Psybre/kintsugi`.
Official deadline: **Sunday, December 13, 2026, 9:00 AM ET = 8:00 AM Costa Rica**.
Internal deadline: **Saturday, December 12, 21:00 Costa Rica**. Sunday is for emergencies only; resubmission is allowed and the last submission counts.

This document defines **what the project is and what it is not**, its full scope (all 3 parts), the architecture, the flows, the video script and the submission. The day-by-day steps and who does what are in [`AGENTS.md`](./AGENTS.md).

---

## 0. One sentence

A digital artwork split into 12 shards stored on Walrus through Morse. Each shard **really dies** when its storage expires. Patrons pledge USDC on Arc to rescue a shard. If someone who kept a copy brings it back, the blob ID proves it is the original piece and the Arc contract pays the rescue. The repair is drawn as a **gold seam** that anyone can verify across all three layers: Walrus, Morse and Arc.

**Pitch (for the organizer, the form and the README):**

> Every file on Walrus has a death date. Kintsugi is an artwork whose shards really expire on Walrus. Patrons pledge USDC on Arc to rescue a shard. Anyone who kept a copy can bring it back: the blob ID proves it is the original bytes, Morse records the restoration as a new revision, and Arc pays the rescuer. The repair is drawn as a gold seam that anyone can verify on Walrus, Morse and Arc.

---

## 1. What the project is

### 1.1 Concept
Kintsugi is the Japanese art of repairing broken pottery with gold: the crack is not hidden, it becomes part of the object's history.

In this project:

| Real pottery | Kintsugi on Walrus |
|---|---|
| The vessel | An original image (a code-generated vessel) split into 12 shards |
| Breaking | The shard's Walrus blob **expires** (its epochs run out) or is **deleted** by its owner |
| Keeping the pieces | Having downloaded a copy of the shard while it was alive |
| Gluing the piece | Re-uploading **exactly the same bytes** → same blob ID → the shard exists again |
| The gold | The USDC patrons put on Arc, which the contract pays to whoever rescued the shard |
| The object's history | The Morse revision history: rev 0 original → rev 1 restored → … |

### 1.2 Locked narrative (do not change)
- **Patrons** (anyone) put USDC into a shard's rescue pool on Arc.
- The **rescuer** (whoever kept a copy) brings the shard back and **collects** the pool.
- **Gold** = the USDC paid to the rescuer. Seam thickness is proportional to the amount. Label: rescuer address + amount + number of patrons.
- USDC **does not pay for storage**. The backend pays storage in WAL/SUI (cents). This keeps the project out of "pay for storage", which is on the banned list.
- Paying through the Memo contract (the rescuer paying) was dropped. The flow is now pledge → rescue → payout to the rescuer.

### 1.3 Why it's original (research summary)
- Of the 13 public entries in the challenge, almost all are "payment + receipt/hash" or "seal and reveal". None uses **storage expiry** as material.
- Walrus has something Arweave and IPFS don't: storage is a lease with a **public, on-chain-verifiable expiry**. And the **blob ID is derived from the content**, so it proves authenticity without an oracle.
- Closest precedents: kintsugi-themed artworks (static images), Plantoid, Hot Potato and Entropy (artworks that live or die through people's actions). None uses storage expiry or revisions.
- Honest limit: "not found" ≠ "doesn't exist". Arcwish, Vellum, AgentSeal and Proteus have no public repo.

---

## 2. What it is NOT (to avoid confusion)

- **Not** an NFT gallery. Nothing gets minted.
- **Not** "pay to store files". USDC rewards the rescue; it does not buy storage.
- **Not** a paywall, tips, payment receipts or authorship certificates.
- **Not** a commit-reveal game or a time capsule.
- **No** Seal or encryption: all content is public, so it works the same on testnet and mainnet.
- **No** AI agents in the product. AIs are only used for development.
- **Not** trustless: in the MVP a **verifier** (our backend) confirms the restoration and Arc releases the payout once. This is stated openly in the README and the video.

---

## 3. How it meets the challenge

| Requirement | How we meet it |
|---|---|
| Move USDC on Arc | Pledges (`fund`) and rescue payouts (`release`) in the `KintsugiRescue` contract on Arc testnet. Optional: also on Arc mainnet |
| Store content on Walrus through Morse | The 12 shards and the artwork manifest are public Morse entries. Each restoration is a new revision |
| Make them work together | Arc stores each shard's original blob ID and **only pays if the restored blob ID matches**. Walrus decides whether a shard is alive or dead. Morse keeps the history. The artwork is rendered by reading all three layers |
| Video ≤ 2 min | Script in section 13 |
| Mainnet bonus | Optional part at the end (section 15) |

**What breaks if you remove a piece:**
- **Without Walrus**, nothing ever breaks and there is no proof that the piece is the original.
- **Without Morse**, there is no repair history and no public manifest of the artwork.
- **Without Arc**, no one funds or collects the rescue, and there is no gold to draw.

---

## 4. Full scope (all 3 parts ship in this submission)

### Part 1 — Real restoration (core)
1. Generate an original vessel in code and split it into **12 shards** (irregular Voronoi shapes, transparent PNGs) plus a manifest with their positions.
2. Publish each shard as a **public Morse entry** in a blob-mode collection, with staggered epochs:
   - **6 "mortal" shards** with `--epochs 1`: they expire on their own at the next testnet epoch change (1 epoch ≈ 1 day).
   - **6 "long-lived" shards** with `--epochs 5`: they can be broken on demand by deleting the blob (if test T-DEL passes), so takes can be repeated.
3. Publish the artwork **manifest** (JSON with shards, positions, entryIds, original blob IDs) as another Morse entry.
4. Detect each shard's state: **ALIVE** (the aggregator serves it), **BROKEN** (it can't be read and its object expired or was deleted) or **RESTORED**.
5. Restore: the rescuer uploads a file. The system computes its blob ID **without storing it**. If it matches the original, it publishes it as a **new revision** of the same Morse entry, checks that the blob is certified and that the bytes can be read back. If it doesn't match, it rejects it with "this shard belongs to another vessel".
6. **Take reset:** a command to break a long-lived shard again (delete its blob) and repeat the demo.

**Part 1 acceptance:** a shard that couldn't be read is readable again after uploading the correct copy, with the **same blob ID**, and Morse shows a new revision. A different file is rejected.

### Part 2 — Verifiable seam
Clicking a gold seam opens a panel with three proofs, **read directly by the browser** (without trusting our backend), with explorer links:
- **Walrus:** restored blob ID = original blob ID ✓ · new Blob object on Sui (object ID different from the original) ✓ · certified (certified epoch) ✓ · new end epoch ✓. Links to the aggregator and to Suiscan.
- **Morse:** the entry has revision `#n` whose blob points to the new object ✓ · revision author ✓ · the original rev 0 is still in the history ✓.
- **Arc:** the `Mended` event shows the USDC amount, the rescuer's wallet and the same blob ID ✓. Link to Arcscan.
- Shown side by side: **"same content, new storage"** (same blob ID, different object ID).

**Part 2 acceptance:** a judge can open all three links and check the data without using our app.

### Part 3 — Rescue reward on Arc
1. `KintsugiRescue` contract on Arc testnet:
   - The owner registers each shard's original blob ID.
   - Anyone pledges USDC to a shard (`fund`).
   - The verifier calls `release` **only if the restored blob ID matches the registered original**. The contract checks this on-chain.
   - It pays the whole pool to the rescuer once: the pool resets to 0 and the restoration counter increments.
   - `Funded` and `Mended` events, which the web app reads to draw the gold.
2. Web: a **"Sponsor"** button (approve + fund with the wallet on Arc testnet) and a **"Return shard"** button (connect wallet = rescuer address + upload file).
3. The rescuer signs a message with their wallet to prove they control the address that will be paid.

**Part 3 acceptance:** two patrons fund shard 7, the rescuer returns it, and the contract transfers the pool to them. The `Mended` event appears and the seam is drawn with their address and the amount.

### Out of scope (do not build)
Seal or encryption · AI agents in the product · open verifier market · refunding the pool to patrons (only the owner can sweep the balance) · NFTs · Walrus Sites with SuiNS · StableFX, CCTP or x402 · mobile · UI localization (the UI is in English).

---

## 5. Architecture

```
                    ┌───────────────────────────── Browser (web/, Next.js on Vercel) ───────────────────────────────┐
                    │  Vessel grid · ALIVE/BROKEN/RESTORED states · gold seams · verification panel                 │
                    │  Sponsor (wagmi → Arc) · Return shard (uploads file to the restorer)                          │
                    └───────┬──────────────────────┬───────────────────────────┬──────────────────────┬──────────────┘
                            │ read bytes / HEAD    │ read Blob objects         │ read entries/revs    │ read events / tx
                            ▼                      ▼                           ▼                      ▼
                   Walrus aggregator         Sui RPC (testnet)          Morse (SDK, read)        Arc RPC (testnet)
                            ▲                      ▲                           ▲                      ▲
                            │                      │                           │                      │ release()
                    ┌───────┴──────────────────────┴───────────────────────────┴──────────────────────┴──────────────┐
                    │  restorer/ (Node + TS, runs locally; optional Docker deploy)                                   │
                    │  1) walrus blob-id (compute without storing) 2) compare with original 3) morse revision publish-direct │
                    │  4) walrus blob-status (certified) 5) read bytes from aggregator 6) KintsugiRescue.release()    │
                    └─────────────────────────────────────────────────────────────────────────────────────────────────┘
                                                        KintsugiRescue contract (Arc testnet; optional mainnet)
```

### Components
| Folder | What it is | Runs on |
|---|---|---|
| `contracts/` | Foundry: `KintsugiRescue.sol` + tests + deploy scripts | Arc testnet (and optionally mainnet) |
| `restorer/` | Node/TS service (Express) + `kintsugi` CLI wrapping `walrus` and `morse`. Holds the verifier key and the Sui key | Local (Esteban's machine). Optional: Render/Fly with Docker |
| `web/` | Next.js (App Router) + Tailwind + wagmi/viem. Public reads and actions with the user's own wallet only | Vercel (public) and local for the video |
| `shared/` | Types, exported ABI, blob ID conversion, manifest schema, network config | Imported by web and restorer |
| `art/` | Vessel and shard generator. Output in `art/out/` | Local |
| `scripts/` | Setup, seed, go/no-go tests, healthcheck, shard reset | Local |
| `config/` | Generated files **with no secrets**: `deployments.testnet.json`, `fragments.testnet.json` | Committed |

**Why the restorer isn't on Vercel:** it needs the `walrus` (Rust) and `morse` (Node CLI) binaries plus private keys. Vercel serves the public artwork and the verification panel, which only read data. The video is recorded with everything running locally, and the public Vercel version lets judges view and verify the artwork at any time.

---

## 6. Data model

### 6.1 Morse
- **Publication:** `Kintsugi` (slug `kintsugi-psybre`, or with a random suffix if taken).
- **Collection `shards`** (**blob** mode, not quilt: in a quilt every shard would die together). One entry per shard: `shard-01` … `shard-12`. Rev 0 = original; each restoration adds a public revision.
- **Collection `meta`:** entry `manifest` (JSON). Rev 0 = initial manifest; it can be revised if something changes.

### 6.2 Manifest (`config/fragments.testnet.json` and the `manifest` entry in Morse)
```json
{
  "work": "Kintsugi #1",
  "network": "testnet",
  "canvas": { "width": 1200, "height": 1200 },
  "publicationId": "0x…",
  "collections": { "shards": "…", "meta": "…" },
  "manifestEntryId": 0,
  "fragments": [
    {
      "id": 7,
      "slug": "shard-07",
      "entryId": 6,
      "originalBlobId": "base64url…",
      "originalBlobIdHex": "0x…(32 bytes)",
      "originalObjectId": "0x…",
      "sha256": "…",
      "epochsAtSeed": 1,
      "mortal": true,
      "polygon": [[x,y], …],
      "bbox": { "x": 0, "y": 0, "w": 0, "h": 0 },
      "file": "art/out/shards/shard-07.png"
    }
  ]
}
```

### 6.3 `KintsugiRescue` contract (interface)
```solidity
// USDC ERC-20 on Arc: 6 decimals through the ERC-20 interface (native uses 18; DO NOT use msg.value)
constructor(address usdc, address verifier)

function registerFragment(uint256 fragmentId, bytes32 originalBlobId) external onlyOwner // once per shard
function fund(uint256 fragmentId, uint256 amount) external         // transferFrom(patron → contract); emits Funded
function release(
    uint256 fragmentId,
    address rescuer,
    bytes32 restoredBlobId,     // must == originalBlobId[fragmentId]
    uint64  morseRevision,      // index of the new Morse revision
    bytes32 suiObjectId         // new Blob object on Sui
) external onlyVerifier          // pays the full pool to the rescuer; pool = 0; restorations++ ; emits Mended
function setVerifier(address v) external onlyOwner
function sweep(uint256 fragmentId, address to) external onlyOwner  // recover unused balance

mapping(uint256 => bytes32) public originalBlobId;
mapping(uint256 => uint256) public pool;          // USDC (6 dec)
mapping(uint256 => uint256) public restorations;
mapping(uint256 => uint256) public patronCount;   // pledges in the current cycle

event FragmentRegistered(uint256 indexed fragmentId, bytes32 originalBlobId);
event Funded(uint256 indexed fragmentId, address indexed patron, uint256 amount, uint256 newPool);
event Mended(uint256 indexed fragmentId, uint256 indexed cycle, address indexed rescuer,
             uint256 amount, bytes32 blobId, uint64 morseRevision, bytes32 suiObjectId, uint256 patrons);
```
Rules: `release` reverts if `restoredBlobId != originalBlobId`, if `pool == 0` or if the shard isn't registered. Use `SafeERC20` and `ReentrancyGuard`.

### 6.4 Blob ID ↔ bytes32
- On Walrus, the blob ID is a `u256` displayed as **URL-safe base64** (32 bytes).
- `shared/` implements `blobIdToBytes32()` and `bytes32ToBlobId()`, with a test that uses a real pair (output of `walrus blob-status` or the Blob object on Sui).
- **[VERIFY]** the byte order (little-endian vs big-endian) with that real pair before registering shards in the contract.

---

## 7. Detailed flows

### 7.1 Seed (Friday night, as early as possible)
1. `art/` generates `vessel.png` and 12 shards (transparent PNGs) + `polygons.json`.
2. `scripts/seed.ts`:
   - Creates the publication and collections in Morse (testnet).
   - `morse entry add shard-XX --file … --content-type image/png --epochs <1|5> --json` → saves the entryId.
   - Reads the entry and the Blob object → `originalBlobId`, `originalObjectId`, end epoch.
   - Computes the local SHA-256.
   - Publishes the manifest as the `manifest` entry.
   - Writes `config/fragments.testnet.json`.
3. `contracts/script/Register.s.sol` → `registerFragment` for all 12 (bytes32).
4. Copies the shards to `demo/rescuer-copies/` (gitignored), which stands for "what people kept".

> ⚠️ **Critical rule:** never upload **another copy** of a mortal shard to Walrus, not even in tests. If another copy with the same blob ID exists, the shard won't die. Tests use different files (`canary-*.png`).

### 7.2 Death
- **Natural:** the 6 mortal shards expire at the start of their end epoch. Confirm on Saturday morning with `walrus blob-status` and a HEAD request to the aggregator.
- **On demand (for takes):** `scripts/break.ts <fragmentId>` → `walrus delete` on the long-lived shard's Blob object. This requires the owner to be the backend wallet (test T-OWN). Then wait until the aggregator stops serving it (test T-DEL measures how long that takes).
- **Source of truth for BROKEN:** the aggregator doesn't serve it **or** the object is expired/deleted on-chain. If the aggregator caches, the on-chain state wins, and the video says so.

### 7.3 Pledge
The user connects their wallet (Arc testnet) → `USDC.approve(rescue, amount)` → `rescue.fund(id, amount)` → `Funded` event → the UI shows the pool and the patron count in under a second (Arc finality).

### 7.4 Restoration
1. The rescuer connects their wallet and signs `Kintsugi rescue: fragment {id}, nonce {n}`.
2. They upload the file to `POST /restore` (restorer).
3. The restorer verifies the signature → checks that the shard is BROKEN → runs `walrus blob-id <file>` (computes without storing; **[VERIFY]** that the command exists; if not, compute it with the Walrus TS SDK, `encodeBlob`) → compares with `originalBlobId`.
   - On mismatch: responds `409 FOREIGN_SHARD` ("this shard belongs to another vessel").
4. `morse revision publish-direct <entryId> --file <file> --content-type image/png --epochs 5 --json`.
5. Reads the entry (`morse entry get`) → new revision index, new Blob object, author.
6. `walrus blob-status --blob-id <id>` → certified + end epoch + certification event.
7. Reads the bytes back from the aggregator → SHA-256 = the original's.
8. `KintsugiRescue.release(id, rescuer, blobIdBytes32, revIndex, suiObjectIdBytes32)` with the verifier key → tx hash.
9. Returns all the details → the UI draws the gold and opens the verification panel.

### 7.5 Verification (Part 2)
The panel ignores the restorer's response and **re-reads everything** from the browser: aggregator, Sui RPC (Blob object), Morse (revisions) and Arc (`Mended` event by `fragmentId`). It shows ✓ or ✗ plus the links.

### 7.6 Forged piece
`demo/foreign-shard.png` (a shard from another vessel generated with a different seed). Uploading it → visible rejection.

### 7.7 Take reset
`scripts/break.ts <id>` breaks a long-lived shard again; then it gets pledged again (the pool was reset to 0) and the take is repeated. Mortal shards have no reset: there are 6 of them to use across takes.

---

## 8. Restorer API
| Method | Route | What it does |
|---|---|---|
| GET | `/health` | `walrus` and `morse` versions, network, public addresses |
| GET | `/state` | State of the 12 shards (ALIVE/BROKEN/RESTORED, epochs, pool) |
| GET | `/epoch` | Current Walrus epoch (from `walrus info --json`) |
| POST | `/restore` | multipart: `fragmentId`, `file`, `rescuer`, `signature`, `nonce` → flow 7.4 |
| POST | `/break/:id` | Demo mode only (`DEMO_ADMIN_TOKEN`): deletes a long-lived shard's blob |

The equivalent CLI (`pnpm kintsugi restore --id 7 --file … --rescuer 0x…`) lets judges reproduce the flow from the repo.

---

## 9. Frontend (screens)
1. **Artwork (home):** the vessel with its 12 shards. Alive shards render their image from the aggregator, broken ones render as a hole with a crack, and restored ones render with a gold seam (SVG, thickness ∝ USDC). Each alive shard shows a "dies at epoch N" counter.
2. **Shard panel:** state, epochs, pool, patrons, a "Sponsor" button, a "Return shard" button (if broken) and a "Download a copy" button (if alive: "take a piece home").
3. **Verification panel** (when you click a seam): three columns, Walrus / Morse / Arc, with ✓ and links.
4. **History:** a per-shard timeline (rev 0 → death → rev n) read from Morse and Arc events.
5. Footer: contract address, Morse publication, repo links.

Look and feel: dark lacquer-like background, gold `#D4AF37` with a subtle glow, serif headings. No third-party images: everything is generated.

---

## 10. Networks and configuration

| Item | Value | Status |
|---|---|---|
| Arc testnet chain ID | 5042002 | Confirmed (the RPC responded, per the other AI) |
| Arc mainnet chain ID | 5042 | Docs |
| Arc testnet RPC | `https://rpc.testnet.arc.io` | Seen in challenge repos; **[VERIFY]** on docs.arc.io |
| Arc testnet explorer | `https://testnet.arcscan.app` | Docs |
| USDC on Arc (ERC-20, 6 dec) | `0x3600000000000000000000000000000000000000` | Seen in challenge repos; **[VERIFY]** at docs.arc.io/arc/references/contract-addresses |
| Arc testnet USDC faucet | `https://faucet.circle.com` | Docs (manual, Esteban does it) |
| Arc minimum fee | minimum base fee 20 gwei | Docs |
| Walrus epoch testnet / mainnet | 1 day / 2 weeks; max 53 epochs | Docs |
| Walrus testnet aggregator | **[VERIFY]** on docs.wal.app (network reference) | — |
| Morse CLI / SDK | `@arcadiasystems/morse-cli` (≥0.13), `@arcadiasystems/morse-sdk` (≥0.11) | Docs |
| Sui explorer | `https://suiscan.xyz/testnet/object/<id>` | — |

**.env (local, never committed)** — `.env.example` is committed:
```
# Arc
ARC_TESTNET_RPC=
ARC_CHAIN_ID=5042002
USDC_ADDRESS=0x3600000000000000000000000000000000000000
DEPLOYER_PRIVATE_KEY=
VERIFIER_PRIVATE_KEY=
PATRON_A_PRIVATE_KEY=
PATRON_B_PRIVATE_KEY=
RESCUER_PRIVATE_KEY=
RESCUE_CONTRACT_ADDRESS=
# Sui / Walrus / Morse
MORSE_PRIVATE_KEY=          # suiprivkey1...
MORSE_NETWORK=testnet
MORSE_PUBLICATION=
MORSE_COLLECTION_SHARDS=
WALRUS_AGGREGATOR_URL=
SUI_RPC_URL=
# Restorer
RESTORER_PORT=8787
DEMO_ADMIN_TOKEN=
# Web (public, also on Vercel)
NEXT_PUBLIC_ARC_RPC=
NEXT_PUBLIC_ARC_CHAIN_ID=5042002
NEXT_PUBLIC_RESCUE_CONTRACT=
NEXT_PUBLIC_USDC_ADDRESS=
NEXT_PUBLIC_WALRUS_AGGREGATOR=
NEXT_PUBLIC_SUI_RPC=
NEXT_PUBLIC_RESTORER_URL=http://localhost:8787
```

---

## 11. Assumptions and go/no-go tests (Friday, before building on top)

| ID | Test | Passes if | If it fails |
|---|---|---|---|
| T-INST | CLIs installed: `sui`, `walrus`, `morse`, `forge`, `cast` | `--version` OK | Blocking: fix before continuing |
| T-DEL | Upload `canary-del.png` (deletable), delete it and HEAD the aggregator every 30 s | The aggregator stops serving it within ≤ 10 min | Use only natural deaths (6 mortal shards) and on-chain state as the truth |
| T-SAME | Re-upload `canary-del.png` after deleting it | **Same blob ID** and readable again | Verify with SHA-256 + `walrus blob-id`, and adjust the wording |
| T-BLOBID | `walrus blob-id canary-x.png` computes the ID without storing | Exists and matches the ID from storing | Compute with the Walrus TS SDK, or store and compare (acceptable) |
| T-MORSE | Morse entry + `revision publish-direct` on the same entry + `entry read <id> 0` | New head, rev 0 readable, `entry get` shows the new blob | One new entry per restoration, linked by slug in the manifest |
| T-OWN | Owner of the Blob object Morse creates (`sui client object <id>`) | It's the backend wallet → can delete and extend | Natural deaths only |
| T-REV-DEAD | New revision on an entry whose current revision is already dead (tested with the deleted canary) | Works | One new entry per restoration |
| T-ARC | Deploy a mock ERC-20 or transfer USDC on Arc testnet with `cast` | Tx confirmed | Check the RPC, the fee (≥20 gwei) and the funds |
| T-ENDIAN | Blob ID ↔ bytes32 conversion with a real pair | Exact round trip | Fix the byte order |

**Go/no-go rule (Friday ~20:45):** if T-INST, T-MORSE and T-ARC pass, continue with full Kintsugi. T-DEL and T-OWN only decide whether on-demand breaks are possible; natural deaths happen either way. If T-MORSE or T-ARC fail and aren't fixed within 30 min, notify Esteban.

---

## 12. High-level schedule (per-AI detail in AGENTS.md)

| Block (CR time) | Outcome |
|---|---|
| Fri 18:45–19:15 | Repo created, wallets and keys generated, CLIs installed, faucets |
| Fri 19:15–20:45 | Go/no-go tests · contract + tests · art generator · web skeleton |
| Fri 20:45–21:30 | **Testnet seed** (mortal shards start their clock) · contract deploy · shard registration |
| Fri 21:30–00:30 | Restorer working via CLI · grid and states on the web · Vercel connected |
| Sat 08:00–12:00 | End-to-end restoration from the web · verification panel · wallet pledges |
| Sat 12:00–14:00 | Full rehearsal · fixes · README · public Vercel |
| Sat 14:00–17:00 | Video recording and editing |
| Sat 17:00–19:00 | Mainnet bonus (if Esteban approves spending) · polish |
| Sat 19:00–21:00 | **Form submission** · buffer |
| Sun 06:00–07:30 | Emergencies or resubmission only |

---

## 13. Video script (≤ 2:00)

| Time | Visual | Voiceover |
|---|---|---|
| 0:00–0:10 | The full vessel with "dies at epoch N" counters | "Everything online pretends to last forever. On Walrus, every file has a death date." |
| 0:10–0:25 | Two wallets pledge to shard 7: the pool grows live and Arc confirms in < 1 s | "Patrons pledge USDC on Arc to rescue shard 7 — before it dies." |
| 0:25–0:45 | Terminal with a visible date: expired `walrus blob-status` + `curl` 404 → the shard cracks on the web | "I stored this shard on Friday with one epoch. Today it's really gone. Not an animation." |
| 0:45–1:05 | The rescuer connects her wallet and uploads her copy → "same blob ID ✓" → Morse revision → `release` on Arc → the gold seam appears with her address and the amount | "She kept a copy. The blob ID proves it's the original bytes. Morse records the repair. Arc pays her." |
| 1:05–1:15 | Attempt with a piece from another vessel → rejected | "You can't fake a memory." |
| 1:15–1:40 | Click the seam → Walrus / Morse / Arc panel with ✓ → open Suiscan and Arcscan | "Every seam is verifiable on all three layers. Same content, new storage." |
| 1:40–1:52 | Simple diagram of the 3 layers | "Remove Walrus and nothing ever breaks. Remove Arc and no one gets paid. Remove Morse and the history is gone." |
| 1:52–2:00 | Vessel with several seams + repo + contract + entry ID | "Walrus forgets. People remember. Arc pays the ones who remembered. Kintsugi — built in Costa Rica." |

Notes: record in 1080p and in short takes, voiceover separately. If the aggregator caches, show `blob-status` (on-chain) as proof of death and say so.

---

## 14. Submission

- [ ] Public repo `github.com/Psybre/kintsugi` with an English README: what it is, how to verify in 2 minutes without a wallet, architecture, how to run it, trust model, limitations.
- [ ] Video ≤ 2:00 (unlisted YouTube or Loom).
- [ ] Short description (draft):
  > Kintsugi turns Walrus storage expiry into art. Shards of an artwork really die when their Walrus epochs end. Patrons pledge USDC on Arc; anyone who kept a copy can restore a shard — the blob ID proves it's the original bytes, Morse records the repair as a new revision, and the Arc contract pays the rescuer only if the restored blob ID matches the original. Every gold seam is verifiable on Walrus, Morse and Arc.
- [ ] Morse entry ID of the manifest (+ publication ID) and a sample Walrus blob ID.
- [ ] Esteban's Arc address for the winner NFT.
- [ ] Make sure everything is on testnet with enough epochs: the manifest and long-lived shards get `--epochs 10` before submitting, so they stay alive during judging. Mortal shards are left dead or restored on purpose.

---

## 15. Mainnet bonus (optional; requires Esteban's OK because it uses real money)
- **Arc mainnet:** deploy `KintsugiRescue`, register 1 shard, `fund` 1 USDC and do a real `release`. Cost: the USDC in the pool + fractions of a cent in gas.
- **Walrus mainnet:** 1 shard on Morse mainnet (requires buying SUI and WAL; no faucet) and break it by deleting it (if T-DEL passed). If time runs out, do Arc mainnet only and say so.
- Documented in the README as "Mainnet proof".

---

## 16. Risks and fallbacks

| Risk | Signal | Fallback |
|---|---|---|
| The aggregator keeps serving an expired or deleted blob | T-DEL or Saturday morning | On-chain state wins (object expired/deleted), say it on camera, and have the web read the Blob object as well as the aggregator |
| Mortal shards don't expire in time | At 12:00 Saturday they're still alive | Break long-lived shards by deletion (if T-DEL passed). If not: film `end_epoch` and the current epoch, and show the mechanic with the canary |
| `walrus blob-id` doesn't exist | T-BLOBID | Compute it with the TS SDK. If that fails too: store and compare (storing is the restoration anyway) |
| Morse doesn't allow revising a dead entry | T-REV-DEAD | One new entry per restoration, linked in the manifest |
| Testnet reset | Objects disappear | `pnpm seed` recreates everything in ~10 min. Keep local copies |
| Slow faucets | No funds | Request early; distribute USDC across wallets with `cast send` |
| Conflicts between 3 AIs in the repo | Broken merges | Folder ownership, small commits, `git pull --rebase` before every push (see AGENTS.md) |
| Running out of time | More than 2 h behind on Saturday | Cut order: History → rescuer signature → download copy → mainnet bonus. The core of Parts 1, 2 and 3 is **never** cut |

---

## 17. Quick glossary
- **Blob:** a file stored on Walrus. **Blob ID:** its identifier, derived from the content. **Blob object:** the Sui record with owner, epochs and certification.
- **Epoch:** Walrus's unit of time (testnet ≈ 1 day). A blob expires **at the start of its end epoch**.
- **Entry / revision (Morse):** an entry is a piece of content; each change adds an immutable revision.
- **Verifier:** the backend key authorized to call `release`.
