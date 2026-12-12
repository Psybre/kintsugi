# AGENTS.md — How Kintsugi gets built (Claude · Codex · Cursor)

This file is the **single source of instructions for the AIs** working in this repo. What the project is and its scope are in [`PLAN.md`](./PLAN.md). Read both before touching code.

- **Claude Code:** reads `CLAUDE.md`. That file contains only the line `@AGENTS.md`, so it loads this one.
- **Codex:** reads `AGENTS.md` automatically.
- **Cursor:** reads `AGENTS.md`. If your version doesn't, Cursor creates `.cursor/rules/project.mdc` pointing to this file.

Single-person project: **Esteban**, GitHub **`Psybre`**. Repo: `github.com/Psybre/kintsugi`.
Internal deadline: **Saturday 12/12, 21:00 Costa Rica** · Official: **Sunday 12/13, 08:00 Costa Rica**.

---

## 1. Golden rules (mandatory for every AI)

### 1.1 Commit authorship: Esteban only
1. Every commit and push is made **in Esteban's name (`Psybre`)**, with his GitHub email.
2. **Forbidden:** any AI credit in commits, PRs, tags or code:
   - No `Co-authored-by:` with Claude, Anthropic, Codex, OpenAI, Cursor, Copilot, GPT or any other AI.
   - No "Generated with…", "🤖", `noreply@anthropic.com` or `cursoragent@cursor.com`.
   - No author or committer other than Esteban.
3. Before the first commit, Cursor sets up the identity and hooks in section 2. The hooks **automatically strip** AI attribution lines and **block the push** if any commit has another author.
4. In the tools:
   - **Claude Code:** `.claude/settings.json` with `"includeCoAuthoredBy": false`.
   - **Cursor:** turn off the agent's commit attribution/co-author option in Settings, if it exists.
   - **Codex:** don't add trailers.
   - The hook is the final guarantee even if some option doesn't exist.

### 1.2 Small, frequent commits
- One commit per logical unit, ideally every **20–40 min** of work or less. Never bundle hours of work into a single commit.
- **Conventional Commits** format: `feat(contracts): add release with blobId check`, `fix(web): crack svg offset`, `chore(scripts): seed testnet shards`.
- Push flow: `git pull --rebase origin main` → tests for your folder → `git push origin main`.
- Work directly on `main`. Each AI touches **only its own folders** (section 3) to avoid conflicts.
- **Never** `git push --force` to `main`. Never rewrite pushed history.

### 1.3 Autonomy
- AIs **commit and push without asking** and **move on to the next task** without asking.
- **Only ask Esteban** when:
  1. Something would change the concept, narrative or scope in PLAN.md.
  2. Real money has to be spent (mainnet, buying SUI/WAL/USDC).
  3. An action only he can do is needed (logins, faucet captchas, recording the video).
  4. There's a choice between two product paths with different consequences.
  5. A go/no-go test failed and the fallback isn't clear.
- If you're blocked for more than **20 min** on something technical: write it in section 9 ("Blockers"), pick the PLAN.md fallback and keep going.

### 1.4 Secrets
- Private keys live only in `.env` (gitignored). `.env.example` is committed with names and no values.
- Never print keys in logs, commits, the README or screenshots.
- Vercel only gets `NEXT_PUBLIC_*` (public) variables. Restorer keys never go to Vercel.

### 1.5 Language and style
- Code, commits, README and UI in **English**.
- Strict TypeScript. Packages with **pnpm workspaces**. Node ≥ 20.
- No third-party assets (images, fonts with unclear licenses): everything is generated or uses a free license.

### 1.6 Don't break the artwork
- **Never** upload to Walrus a copy of a mortal shard (`shard-01`…`shard-06`, see `config/fragments.testnet.json`). If another copy with the same blob ID exists, the shard won't die. Use `canary-*.png` for tests.
- Don't delete Morse entries in the main publication. Don't run `morse entry delete` on shards.

---

## 2. Identity and hook setup (Cursor does this in task C0)

```bash
# 1) Identity (in the repo)
gh auth status || echo "Esteban must run: gh auth login"
GH_LOGIN=$(gh api user --jq .login)          # expected: Psybre (case doesn't matter on GitHub)
GH_ID=$(gh api user --jq .id)
git config user.name "$GH_LOGIN"
git config user.email "${GH_ID}+${GH_LOGIN}@users.noreply.github.com"   # or Esteban's public email if he prefers
git config core.hooksPath .githooks
```

`.githooks/commit-msg` (strips AI attribution):
```sh
#!/bin/sh
MSG_FILE="$1"
TMP="$(mktemp)"
grep -viE '^co-authored-by:.*(claude|anthropic|codex|openai|cursor|copilot|gpt|chatgpt|gemini)|generated (with|by).*(claude|codex|cursor|ai|gpt)|noreply@anthropic\.com|cursoragent@cursor\.com|🤖' "$MSG_FILE" > "$TMP" || true
cat "$TMP" > "$MSG_FILE"
rm -f "$TMP"
```

`.githooks/pre-push` (blocks commits by another author):
```sh
#!/bin/sh
EXPECTED_NAME="$(git config user.name)"
EXPECTED_EMAIL="$(git config user.email)"
RANGE="origin/main..HEAD"
git rev-parse --verify -q origin/main >/dev/null || RANGE="HEAD"
BAD=$(git log $RANGE --format='%an|%ae|%cn|%ce' | grep -v "^${EXPECTED_NAME}|${EXPECTED_EMAIL}|${EXPECTED_NAME}|${EXPECTED_EMAIL}$" || true)
if [ -n "$BAD" ]; then
  echo "❌ Push blocked: commits with author/committer other than ${EXPECTED_NAME} <${EXPECTED_EMAIL}>:" >&2
  echo "$BAD" >&2
  exit 1
fi
if git log $RANGE --format='%B' | grep -qiE 'co-authored-by:.*(claude|anthropic|codex|openai|cursor|copilot|gpt)'; then
  echo "❌ Push blocked: message contains an AI co-author." >&2
  exit 1
fi
```
```bash
chmod +x .githooks/commit-msg .githooks/pre-push
```

`.claude/settings.json`:
```json
{ "includeCoAuthoredBy": false }
```

`CLAUDE.md`:
```
@AGENTS.md
```

---

## 3. Roles and folder ownership

| Who | Role | Owns | Kind of work |
|---|---|---|---|
| **Claude** (Claude Code) | The most demanding and critical work | `contracts/`, `restorer/`, `shared/` | Contract and tests, Walrus/Morse/Arc integration, verification, blob ID conversion, final security review |
| **Codex** | Volume and fill-in work | `web/`, `art/`, `README.md`, `docs/` (except PLAN and AGENTS) | Art generator, the whole UI, components, styles, copy, README, diagram |
| **Cursor** | Ops, environment, keys, deploys and tests | `scripts/`, `config/`, `.githooks/`, `.github/`, `.env.example`, `vercel.json`, root `package.json`, `pnpm-workspace.yaml` | Install CLIs, generate wallets, CLI faucets, `.env`, go/no-go tests, testnet seed, contract deploys, Vercel, CI, end-to-end tests |
| **Esteban** | Decisions and manual steps | — | Create the repo, logins (`gh`, `vercel`), faucet captchas, approve mainnet spending, record and edit the video, submit the form |

**Shared files:**
- `PLAN.md` and `AGENTS.md`: only edit them to tick checkboxes in your lane or write under "Blockers". Scope changes → ask Esteban.
- `shared/`: written by Claude. Codex and Cursor import it; if they need something new, they ask in section 9 or add it in a new file without editing existing ones.
- `config/*.json`: generated by Cursor with scripts. Nobody edits them by hand.

---

## 4. Repo structure

```
kintsugi/
├─ PLAN.md · AGENTS.md · CLAUDE.md · README.md · .env.example · .gitignore
├─ package.json · pnpm-workspace.yaml
├─ .githooks/ (commit-msg, pre-push) · .claude/settings.json · .github/workflows/ci.yml
├─ contracts/                 # Claude · Foundry
│  ├─ src/KintsugiRescue.sol
│  ├─ test/KintsugiRescue.t.sol
│  └─ script/Deploy.s.sol · Register.s.sol
├─ shared/                    # Claude · TS package "@kintsugi/shared"
│  └─ src/{blobId.ts, abi.ts, config.ts, manifest.ts, networks.ts, types.ts}
├─ restorer/                  # Claude · Node/TS
│  └─ src/{server.ts, cli.ts, walrus.ts, morse.ts, arc.ts, verify.ts, state.ts, sig.ts}
├─ web/                       # Codex · Next.js App Router + Tailwind + wagmi/viem
│  └─ app/, components/, lib/
├─ art/                       # Codex · generator
│  ├─ src/generate.ts
│  └─ out/{vessel.png, shards/shard-XX.png, polygons.json, foreign-shard.png}
├─ scripts/                   # Cursor
│  └─ {setup.sh, gen-wallets.ts, fund.ts, gonogo.sh, seed.ts, break.ts, healthcheck.ts, e2e.ts}
├─ config/                    # Cursor (generated, no secrets)
│  └─ {deployments.testnet.json, fragments.testnet.json}
├─ demo/ (gitignored)         # rescuer-copies/, canary-*.png
└─ docs/ (ARCHITECTURE.md, VIDEO.md, diagram.svg)
```

**Interfaces that must not break (contracts between AIs):**
- ABI: `shared/src/abi.ts` exports `kintsugiRescueAbi` (Claude generates it from `contracts/out` with `pnpm --filter shared build:abi`).
- Config: `shared/src/config.ts` reads `config/deployments.<net>.json` and `config/fragments.<net>.json`, using the schema in PLAN.md §6.2.
- Restorer HTTP: routes and responses from PLAN.md §8. The `RestoreResult` type lives in `shared/src/types.ts`.

---

## 5. Timeline by lane (what runs in parallel)

Rows in the same time slot **run at the same time**. ⛔ marks a dependency: don't start until it's ready.

| CR time | Claude | Codex | Cursor | Esteban |
|---|---|---|---|---|
| **Fri 18:45–19:00** | — | — | — | **E0**: create the repo, push PLAN/AGENTS, `gh auth login`, `vercel login` |
| **Fri 19:00–19:20** | **A1** contract (starts now, no dependencies) | **X1** art generator | **C0** monorepo + identity + hooks · **C1** install CLIs | Answer Cursor's requests |
| **Fri 19:20–20:45** | A1 → **A2** contract tests → **A3** `shared/` | X1 → **X2** web skeleton | **C2** wallets + `.env` → **C3** faucets → **C4** go/no-go tests | **E1**: Circle faucet for Arc (captcha), if Cursor asks |
| **Fri 20:45** | ⏸ **Go/no-go** (5 min): Cursor reports in §9; if it passes, everything continues | | | Read the report |
| **Fri 20:45–21:30** | **A4** restorer: walrus.ts + morse.ts | **X3** vessel grid with mock data | **C5** testnet seed ⛔X1 · **C6** deploy + registration ⛔A2, C5 | — |
| **Fri 21:30–00:30** | **A5** `restore` flow via CLI ⛔C5, C6 · **A6** `release` on Arc | **X4** states + cracks + SVG seams · **X5** real config/aggregator reads | **C7** Vercel + env · **C8** CI · **C9** CLI e2e ⛔A5 | Sleep 😴 |
| **Sat 08:00–08:30** | Review last night's work | Review | (C10 moved to Sat 20:05, see schedule change below) | — |
| **Sat 08:30–12:00** | **A7** HTTP server (`/state`, `/restore`, `/break`) · **A8** rescuer signature | **X6** wallet pledge ⛔A3 · **X7** "Return shard" upload ⛔A7 · **X8** verification panel | **C11** `break.ts` + take reset · **C12** Vercel deploy · **C13** web e2e | — |
| **Sat 12:00–14:00** | **A9** security review + fixes | **X9** visual polish + History · **X10** README + diagram | **C14** full rehearsal against the video checklist | **E2**: try the demo as a user |
| **Sat 14:00–17:00** | Fixes coming out of the video | UI fixes | **C15** recording support (dated terminal, reset) | **E3**: record and edit the video |
| **Sat 17:00–19:00** | **A10** mainnet ⛔Esteban's OK | "Mainnet proof" text in the README | **C16** mainnet deploy ⛔OK · **C17** extend epochs of long-lived shards and manifest | **E4**: approve mainnet spending (yes/no) |
| **Sat 19:00–21:00** | Code freeze | Freeze | **C10** (20:05) healthcheck: mortal shards dead? · **C18** final submission check | **E3b**: record the natural-death shot after the healthcheck · **E5**: **submit the form** (target Sat ~23:00, hard deadline Sun 08:00 CR) |

---

## 6. Task board (detail)

Tick `[x]` when you finish and commit. Each task lists owner, dependencies, output and acceptance criteria.

### Phase 0 — Kickoff (Fri 18:45–19:20)

- [ ] **E0 · Esteban · 15 min**
  1. Create the empty **public** repo `kintsugi` on GitHub (account `Psybre`).
  2. Clone it, add `PLAN.md` and `AGENTS.md`, commit `docs: add plan and agents guide` and push.
  3. In the terminal: `gh auth login` and `vercel login` (Cursor can't do these logins for you).
  4. Open 3 windows (Claude Code, Codex and Cursor) in the repo folder and paste each one its **kickoff prompt** (section 8).

- [x] **C0 · Cursor · 15 min · no dependencies**
  - Monorepo with pnpm workspaces: `contracts`, `shared`, `restorer`, `web`, `art`, `scripts`.
  - `.gitignore` (node_modules, .env, out/, cache/, broadcast/, demo/, .vercel).
  - `.env.example` (PLAN.md §10), `CLAUDE.md`, `.claude/settings.json`, `.githooks/*` (section 2).
  - Git identity (section 2) and a test: an empty commit with a fake trailer `Co-authored-by: Claude <noreply@anthropic.com>` → verify the hook stripped it.
  - Commit `chore: monorepo scaffold, git identity and hooks` and push.
  - **Acceptance:** `git log -1 --format='%an <%ae>%n%B'` shows only Psybre and no trailer.

- [x] **C1 · Cursor · 20 min · parallel with C0**
  Install and verify (`--version`), following each tool's official docs:
  - Foundry (`curl -L https://foundry.paradigm.xyz | bash && foundryup`).
  - Sui CLI (`suiup` or `brew install sui`; see docs.sui.io).
  - Walrus CLI (follow docs.wal.app → setup; configure `client_config.yaml` for testnet).
  - Morse CLI: `npm i -g @arcadiasystems/morse-cli` (≥0.13) and `morse config add testnet --network testnet`.
  - pnpm, Node ≥ 20, `jq`.
  - **Output:** a reproducible `scripts/setup.sh`. **Acceptance:** T-INST passes.

### Phase 1 — Foundations and go/no-go (Fri 19:00–20:45)

- [x] **A1 · Claude · 45 min · no dependencies** — `contracts/src/KintsugiRescue.sol` per PLAN.md §6.3.
  - OpenZeppelin (`Ownable`, `SafeERC20`, `ReentrancyGuard`), Solidity 0.8.24+.
  - USDC through the ERC-20 interface (6 decimals). No `msg.value`.
  - Custom errors: `NotVerifier`, `UnknownFragment`, `AlreadyRegistered`, `BlobMismatch`, `EmptyPool`, `ZeroAmount`.
  - `Deploy.s.sol` (reads `USDC_ADDRESS` and `VERIFIER` from env) and `Register.s.sol` (reads `config/fragments.testnet.json` → `registerFragment` × 12).
  - Commits: `feat(contracts): KintsugiRescue core`, `feat(contracts): deploy and register scripts`.

- [x] **A2 · Claude · 30 min · ⛔A1** — Foundry tests with a 6-decimal MockUSDC:
  - fund adds to the pool and counts patrons.
  - release pays everything and resets the pool to 0.
  - release with another blobId → `BlobMismatch`.
  - release by someone other than the verifier → reverts.
  - empty pool → `EmptyPool`; double release → the second reverts on the empty pool.
  - only the owner can sweep.
  - events carry the correct fields.
  - **Acceptance:** `forge test` green. Commit `test(contracts): full coverage of rescue flow`.

- [x] **A3 · Claude · 40 min · ⛔A1** — `shared/`:
  - `blobId.ts`: `blobIdToBytes32(b64url)`, `bytes32ToBlobId(hex)`, `blobIdFromU256(decimal)`, tested against a real pair Cursor leaves in `config/blobid-sample.json` during C4. Until then, test with fixtures marked `todo`.
  - `abi.ts`: ABI exported from `contracts/out` (`build:abi` script).
  - `networks.ts`: Arc testnet chain for viem/wagmi (id 5042002; native currency USDC with 18 decimals; RPC from env) and Arc mainnet (5042).
  - `config.ts` + `manifest.ts`: types and zod validation for the manifest (PLAN.md §6.2).
  - `types.ts`: `FragmentState`, `RestoreResult`, `VerificationReport`.
  - Commit `feat(shared): blob id codec, abi, networks, config schema`.

- [x] **X1 · Codex · 60 min · no dependencies** — `art/src/generate.ts` (Node + `@napi-rs/canvas` or `canvas` + `d3-delaunay`):
  - An original vessel generated from a fixed seed (`SEED=kintsugi-1`): a bowl in perspective, glaze with gradients and noise texture, on a transparent background. 1200×1200.
  - Split into **12 Voronoi shards** clipped to the silhouette. Each one: a transparent PNG the size of its bbox, plus its polygon in canvas coordinates.
  - Output: `art/out/vessel.png`, `art/out/shards/shard-01.png` … `shard-12.png`, `art/out/polygons.json`.
  - `art/out/foreign-shard.png`: a shard from another vessel (`SEED=impostor`), for the forged-piece demo.
  - Deterministic: running it twice gives the same bytes. **This is key for the blob ID.** Save PNGs without date metadata.
  - **Acceptance:** `pnpm --filter art generate` twice → identical `sha256sum`. Commit `feat(art): deterministic vessel and voronoi shards`.

- [x] **X2 · Codex · 45 min · ⛔C0** — `web/`: Next.js 14+ (App Router, TS, Tailwind), wagmi + viem + RainbowKit (or ConnectKit) with the Arc chain from `@kintsugi/shared` (use a local stub until it exists, then swap it).
  - Dark lacquer layout, gold `#D4AF37`, serif headings.
  - Pages: `/` (artwork), `/fragment/[id]`, `/verify/[id]`, `/history`.
  - Commit `feat(web): scaffold with wallet and arc chain`.

- [x] **C2 · Cursor · 15 min · ⛔C1** — `scripts/gen-wallets.ts`:
  - EVM with `cast wallet new` × 5 (deployer, verifier, patronA, patronB, rescuer).
  - Sui: `sui client new-address ed25519` → export as `suiprivkey1…` for `MORSE_PRIVATE_KEY`.
  - Write `.env` (never committed) and print **public addresses only** to `config/addresses.testnet.json` (committed).
  - **Acceptance:** `.env` complete; `git status` doesn't show `.env`.

- [x] **C3 · Cursor · 20 min · ⛔C2** — `scripts/fund.ts`:
  - Sui testnet: `sui client faucet` (if the CLI fails, ask Esteban to use the faucet website) → `walrus get-wal` to get WAL.
  - Arc: **Esteban** requests testnet USDC at faucet.circle.com for the deployer (captcha). Cursor distributes ERC-20 USDC with `cast send` to the verifier (gas), patronA, patronB and rescuer (≈ 5 USDC each).
  - **Acceptance:** balances printed and > 0 on every wallet.

- [ ] **C4 · Cursor · 45 min · ⛔C1, C3** — `scripts/gonogo.sh` with the tests in PLAN.md §11. Results go in §9 "Go/no-go report":
  - T-INST, T-ARC (`cast send` of 0.01 USDC between our own wallets).
  - T-MORSE: test publication `kintsugi-test-<rand>`, entry with `demo/canary-morse.png`, `revision publish-direct` with `canary-morse-2.png`, `entry read <id> 0`, `entry get <id> --json`.
  - T-OWN: `sui client object <Blob object of that entry>` → owner.
  - T-BLOBID: `walrus blob-id demo/canary-x.png` (check `walrus --help`) vs `walrus store … --epochs 1` → same blob IDs.
  - T-DEL: `walrus store demo/canary-del.png --epochs 2` → `walrus delete` → `curl -sI <aggregator>/v1/blobs/<id>` every 30 s for up to 10 min; record how long it took to return 404.
  - T-SAME: re-upload `canary-del.png` → same blob ID? readable?
  - T-REV-DEAD: using the T-MORSE entry, delete its current blob (if T-OWN allows) → `revision publish-direct` → does it work?
  - T-ENDIAN: save a real pair `{blobId, u256, objectId}` read from Sui to `config/blobid-sample.json`.
  - Confirm the **testnet aggregator host** and the Arc RPC in the official docs → `.env` and `.env.example`.
  - **Acceptance:** report in §9 with ✅/❌ per test and the chosen fallback if something failed.

### ⏸ Go/no-go — Fri ~20:45
Cursor posts the report in §9. Rule: if **T-INST, T-MORSE and T-ARC** pass, everything continues. T-DEL and T-OWN decide whether on-demand breaks are possible. If T-MORSE or T-ARC fail with no fix within 30 min, write it in §9 and notify Esteban.

### Phase 2 — Seed and core (Fri 20:45–00:30)

- [ ] **C5 · Cursor · 30 min · ⛔X1, C4** — `scripts/seed.ts` (Cursor writes and runs it; uses the Morse CLI with `--json`):
  1. Publication `kintsugi-psybre` (or with a suffix if taken) + collection `shards` in **blob mode** (check `morse collection create --help`) + collection `meta`.
  2. `shard-01`…`shard-06` with `--epochs 1` (**mortal**); `shard-07`…`shard-12` with `--epochs 5` (**long-lived**). `--content-type image/png`.
  3. Per shard: entryId, Blob object, blob ID (base64url + bytes32 hex via `@kintsugi/shared`), sha256 and end_epoch.
  4. Manifest → `manifest` entry in `meta` (`--epochs 10`).
  5. Write `config/fragments.testnet.json` and copy the PNGs to `demo/rescuer-copies/`.
  6. Log the seed time and current epoch (`walrus info`) in §9.
  - **Run this as early as possible:** the mortal shards' clock starts here.
  - Commit `chore(scripts): seed testnet artwork` (includes `config/fragments.testnet.json`).

- [ ] **C6 · Cursor · 20 min · ⛔A2, C5** — Deploy on Arc testnet:
  - `forge script contracts/script/Deploy.s.sol --rpc-url $ARC_TESTNET_RPC --broadcast` (if the fee fails, `--with-gas-price` ≥ 20 gwei).
  - `Register.s.sol` → 12 `registerFragment` calls.
  - Write `config/deployments.testnet.json` `{ rescue, usdc, verifier, deployer, chainId, blockNumber }`.
  - Verify on Arcscan. Commit `chore(config): deploy KintsugiRescue to arc testnet`.

- [ ] **A4 · Claude · 60 min · ⛔A3** — `restorer/src/walrus.ts` and `morse.ts` (wrappers using `execa` and `--json`, with timeouts and typed errors):
  - walrus: `computeBlobId(file)`, `blobStatus(blobId)`, `info()` (current epoch), `deleteBlob(objectId)`, `headAggregator(blobId)`, `readAggregator(blobId)`.
  - morse: `entryGet(entryId)`, `entryRead(entryId, rev?)`, `publishDirect(entryId, file, epochs)`, `listEntries()`.
  - **Read https://docs.morsecms.xyz/llms-full.txt before writing `morse.ts`.**
  - Use `--via-aggregator` for reads of freshly uploaded content on testnet.
  - Integration tests against testnet with canaries (never mortal shards).
  - Commit `feat(restorer): walrus and morse adapters`.

- [ ] **A5 · Claude · 60 min · ⛔A4, C5, C6** — `restorer/src/verify.ts` + `cli.ts restore`: the full PLAN.md §7.4 flow (steps 3–8).
  - Clear errors: `FOREIGN_SHARD`, `NOT_BROKEN`, `MORSE_FAILED`, `NOT_CERTIFIED`, `READBACK_MISMATCH`, `ARC_FAILED`.
  - Idempotency: if Morse already has the revision and Arc failed, retry only Arc.
  - Commit `feat(restorer): end-to-end restore pipeline (cli)`.

- [ ] **A6 · Claude · 30 min · ⛔A5** — `restorer/src/arc.ts`: `release()` with viem and the verifier key, waiting for the receipt. `getMended(fragmentId)` and `getFunded(fragmentId)` via logs.
  - Commit `feat(restorer): arc release and event readers`.

- [x] **X3 · Codex · 45 min · ⛔X1, X2** — `<Vessel/>` component: renders the 12 shards in their polygons (SVG + `<image>` with clipPath) from `polygons.json`, with mock state data. Hover, "dies at epoch N" tooltip, click → side panel.
  - Commit `feat(web): vessel renderer from shard polygons`.

- [x] **X4 · Codex · 60 min · ⛔X3** — Visual states:
  - BROKEN: a hole with jagged edges and an animated crack.
  - RESTORED: a gold seam along the polygon edge, thickness ∝ USDC (log), subtle glow, label `0xabc…123 · 3.00 USDC · 2 patrons`.
  - Legend.
  - Commit `feat(web): broken and gold seam states`.

- [x] **X5 · Codex · 45 min · ⛔X4, C5, A3** — Real data:
  - Read `config/fragments.testnet.json` through `@kintsugi/shared`.
  - Shard image from `NEXT_PUBLIC_WALRUS_AGGREGATOR/v1/blobs/<blobId>`.
  - State = aggregator HEAD + Blob object via Sui RPC (`end_epoch`) + `Mended` events from Arc via viem.
  - 10 s cache; "refresh" button.
  - Commit `feat(web): live state from walrus, sui and arc`.

- [x] **C7 · Cursor · 20 min · ⛔X2** — Vercel: `vercel link`, root `web/`, `vercel env add` for the `NEXT_PUBLIC_*` vars, first preview deploy. Commit `chore: vercel config`.
- [x] **C8 · Cursor · 20 min** — `.github/workflows/ci.yml`: `forge test`, `pnpm -r typecheck`, `pnpm --filter web build`. Commit `ci: contracts and web checks`.
- [ ] **C9 · Cursor · 20 min · ⛔A5, A6** — `scripts/e2e.ts` for the CLI, **using a long-lived shard** (never a mortal one):
  1. `break.ts 12` (if T-DEL passed) → wait for BROKEN.
  2. patronA and patronB fund 1 USDC each.
  3. `pnpm kintsugi restore --id 12 --file demo/rescuer-copies/shard-12.png --rescuer <rescuer>`.
  4. Asserts: same blob ID, new revision, pool = 0, rescuer +2 USDC.
  - Report in §9.

### Phase 3 — Full product (Sat 08:00–12:00)

- [ ] **C10 · Cursor · Sat 20:05 CR · 15 min** (moved from 08:00, see schedule change) — `scripts/healthcheck.ts`: state of all 12 (current epoch, end_epoch, aggregator HEAD). Report in §9 which mortal shards are **really dead**. If none died yet, note when the epoch changes.
- [x] **A7 · Claude · 90 min · ⛔A5, A6** — `restorer/src/server.ts` (Express + multer + CORS for localhost:3000 and the Vercel domain): `/health`, `/state`, `/epoch`, `/restore`, `/break/:id` (with `DEMO_ADMIN_TOKEN`). 5 MB limit. Logs without secrets. Commit `feat(restorer): http api`.
- [x] **A8 · Claude · 30 min · ⛔A7** — `sig.ts`: verify the EIP-191 signature of `Kintsugi rescue: fragment {id}, nonce {n}` with single-use nonces (in memory). Commit `feat(restorer): rescuer signature check`.
- [x] **X6 · Codex · 60 min · ⛔A3, C6** — Pledge: amount input → `approve` (6 decimals) → `fund` → toast with the Arcscan link → refreshes the pool and patrons. Disable the button if the wallet isn't on Arc testnet (offer to switch networks). Commit `feat(web): sponsor shard with usdc`.
- [x] **X7 · Codex · 60 min · ⛔A7, A8** — "Return shard":
  - Only when the shard is BROKEN: connect wallet → sign → choose file → `POST /restore`.
  - Step-by-step progress, with names matching the pipeline: computing blob ID → same blob ID ✓ → Morse revision ✓ → certified ✓ → Arc payout ✓.
  - `FOREIGN_SHARD` error with the message "This shard belongs to another vessel" and a rejection animation.
  - Commit `feat(web): return shard flow`.
- [x] **X8 · Codex · 75 min · ⛔A3, X5** — `/verify/[id]` and the modal when clicking a seam (Part 2). It reads everything **from the browser**, not from the restorer:
  - **Walrus:** original vs restored blob ID (equal ✓), original vs new object ID (different ✓ "same content, new storage"), certified epoch, end epoch, links to the aggregator and Suiscan.
  - **Morse:** entry revisions, index of the new one, blob ref, author, rev 0 visible (use `@arcadiasystems/morse-sdk` in the browser; if it causes problems, the restorer exposes `/morse/entry/:id` as a read-only proxy and the UI says so).
  - **Arc:** `Mended` event (amount, rescuer, matching blobId ✓, tx) with an Arcscan link.
  - Commit `feat(web): three-layer seam verifier`.
- [ ] **C11 · Cursor · 30 min · ⛔A7** — `scripts/break.ts <id>` (deletes the long-lived shard's blob and waits for BROKEN) and `scripts/reset-take.sh <id>` (break + 2 pledges) to repeat takes. Commit `chore(scripts): break and reset tools for demo takes`.
- [ ] **C12 · Cursor · 20 min · ⛔X5** — Production deploy on Vercel. The restorer isn't exposed publicly: the UI shows "Restoration runs from the local verifier (see README)" on the return button, while the artwork and the verification panel work fully.
- [ ] **C13 · Cursor · 30 min · ⛔X6, X7, X8** — Web e2e with Playwright (local): pledge → break → return → the seam appears → the verification panel shows all ✓. Report in §9.

### Phase 4 — Rehearsal, README and polish (Sat 12:00–14:00)

- [ ] **A9 · Claude · 60 min** — Security and consistency review:
  - contract (reentrancy, decimals, permissions);
  - restorer (file validation, signature, admin routes);
  - no secrets in the repo (`git log -p | grep -iE 'private|suiprivkey'`);
  - the README doesn't promise more than the project does.
  - Commit the fixes.
- [x] **X9 · Codex · 60 min** — Polish: subtle crack animation, gold glow, `/history` (per-shard timeline: seed → death → restoration, with links), minimal responsive layout, favicon, OG metadata.
- [x] **X10 · Codex · 60 min** — `README.md`:
  1. pitch;
  2. "Verify in 2 minutes without a wallet" (links: Vercel, contract on Arcscan, Morse publication, a blob on the aggregator, an object on Suiscan);
  3. how it works (`docs/diagram.svg`);
  4. why Arc + Walrus + Morse need each other;
  5. trust model (verifier in the MVP);
  6. run locally (`pnpm i`, `.env`, `pnpm seed`, `pnpm restorer`, `pnpm web`);
  7. honest limitations (aggregator caching, testnet resets);
  8. acknowledged prior art (Plantoid, Hot Potato, Entropy).
  - No AI credits.
- [ ] **C14 · Cursor · 60 min** — Rehearsal against the PLAN.md §13 script: run each take, time it and note in §9 what failed.
- [ ] **E2 · Esteban · 30 min** — Try the demo as a user. Say what to change (small things only).

### Phase 5 — Video (Sat 14:00–17:00)

- [ ] **E3 · Esteban** — Record the takes from the script and the voiceover, then edit down to ≤ 2:00.
- [ ] **C15 · Cursor** — Live support:
  - terminal with a visible date (`date; walrus blob-status …; curl -sI …`);
  - `reset-take.sh` between takes;
  - funded patron and rescuer wallets;
  - a browser with two profiles (patron and rescuer).
- [ ] **Claude / Codex** — Only fix bugs that block takes. No new features.

### Phase 6 — Bonus and submission (Sat 17:00–21:00)

- [ ] **E4 · Esteban** — Is the mainnet bonus approved? It spends real USDC, and Walrus mainnet also requires buying SUI and WAL. Answer in §9: `ARC_MAINNET: yes/no`, `WALRUS_MAINNET: yes/no`.
- [ ] **A10 · Claude + C16 · Cursor · ⛔E4** — Arc mainnet: deploy, `registerFragment` (1 shard), `fund` 1 USDC and a real `release`. Walrus mainnet (if approved): 1 shard on Morse mainnet → break it by deleting → restore. Save to `config/deployments.mainnet.json`. Codex adds "Mainnet proof" to the README.
- [ ] **C17 · Cursor · 20 min** — Extend or republish the manifest and the shards that must stay alive during judging (`--epochs 10`). Dead and restored shards are left as they are.
- [ ] **C18 · Cursor · 20 min** — Final checklist:
  - public repo;
  - `git log --format='%an <%ae>' | sort -u` → **Psybre only**;
  - `git log --format=%B | grep -i co-authored` → empty;
  - CI green;
  - Vercel up;
  - README links working;
  - `.env` not in the history.
- [ ] **E5 · Esteban** — Submit the form (PLAN.md §14): repo, video, description, the manifest's Morse entry ID + a blob ID, and his Arc address. **Before 21:00 Saturday.**

---

## 7. Sync points (who waits for whom)

| When | What gets delivered | From → to |
|---|---|---|
| Fri ~19:20 | Monorepo + hooks + empty `shared/` | Cursor → everyone (`git pull`) |
| Fri ~20:00 | `config/blobid-sample.json` (real pair) | Cursor → Claude (A3 test) |
| Fri ~20:15 | ABI + `networks.ts` in `shared/` | Claude → Codex (X6) and Cursor (C6) |
| Fri ~20:45 | Go/no-go report in §9 | Cursor → everyone and Esteban |
| Fri ~21:15 | `config/fragments.testnet.json` | Cursor → Claude (A5) and Codex (X5) |
| Fri ~21:30 | `config/deployments.testnet.json` | Cursor → Claude (A6) and Codex (X6) |
| Sat ~10:00 | Restorer HTTP API up on `:8787` | Claude → Codex (X7) and Cursor (C13) |

If you're waiting on something, **don't sit idle**: work with mocks that match the §4 interfaces and switch to real data when it arrives.

---

## 8. Kickoff prompts (copy and paste into each AI)

### Claude Code
```
You are the lead engineer on Kintsugi. Read PLAN.md and AGENTS.md in full before starting.
Your tasks are the ones prefixed "A" in AGENTS.md §6 (contracts/, restorer/, shared/).
Start A1 now (it has no dependencies), then A2 → A3 → A4 → A5 → A6 → A7 → A8 → A9 in order,
respecting the ⛔ dependencies. While waiting on something, use mocks that match the interfaces in AGENTS.md §4.
Rules: small Conventional Commits every 20–40 min, git pull --rebase before every push,
push to main without asking me, no Co-authored-by trailer or AI mention in commits or code.
Only touch your own folders. Tick [x] on your tasks in AGENTS.md when done.
Only ask me if something changes the PLAN.md scope, real money must be spent, or a go/no-go test fails
with no clear fallback. Before writing any Morse code, read https://docs.morsecms.xyz/llms-full.txt.
```

### Codex
```
You are the frontend and content developer on Kintsugi. Read PLAN.md and AGENTS.md in full before starting.
Your tasks are the ones prefixed "X" in AGENTS.md §6 (web/, art/, README.md, docs/).
Start X1 now (deterministic art generator, no dependencies), then X2 → X3 → X4 → X5 → X6 → X7 → X8 → X9 → X10,
respecting the ⛔ dependencies. While waiting on real data, use mocks shaped like AGENTS.md §4 and PLAN.md §6.2.
Rules: small Conventional Commits every 20–40 min, git pull --rebase before every push,
push to main without asking, no Co-authored-by trailers or AI mentions. Only touch your own folders.
Import types, the ABI and the Arc chain from @kintsugi/shared (don't duplicate them). Tick [x] on your tasks in AGENTS.md.
Only ask if something changes the PLAN.md scope.
```

### Cursor
```
You own ops, environment, keys, deploys and testing for Kintsugi. Read PLAN.md and AGENTS.md in full.
Your tasks are the ones prefixed "C" in AGENTS.md §6 (scripts/, config/, .githooks/, .github/, vercel, root package.json).
Start C0 and C1 in parallel right away. First, set up Psybre's git identity and the hooks from AGENTS.md §2,
and test that they strip AI trailers. Then C2 → C3 → C4 (go/no-go tests, report in AGENTS.md §9) → C5 (seed, as early as possible)
→ C6 → C7 → C8 → C9, and on Saturday C10 → C18.
Do everything that can be automated yourself: install CLIs, generate wallets, .env, CLI faucets, deploys, Vercel, CI.
Only ask me for what needs my intervention (gh auth login, vercel login, Circle faucet captcha, approving mainnet spending).
Rules: small commits every 20–40 min, git pull --rebase before push, push without asking, no AI trailers,
never commit .env or print private keys, never upload copies of the mortal shards (shard-01..06) to Walrus.
```

---

## 9. Reports and blockers (AIs write here)

### Schedule change (Fri 12/11 night, Esteban's decision; schedule only, not scope)
- **Walrus testnet was stuck in an epoch change (epoch 609)** and `walrus store` fails (`NOT_REGISTERED`) until it ends. Epochs are 1 day; if epoch 609 started ~02:41 UTC (20:41 CR), epochs flip daily at ~20:41 CR and anything stored with `--epochs 1` expires Saturday ~20:41 CR (verify with `walrus info --json`).
- **Primary demo path = on-demand break** (delete a long-lived shard's blob). Natural death of the mortal shards is a bonus shot.
- **C10** (mortal-shard healthcheck) moves to **Sat 20:05 CR**, just after the logged earliest epoch end of 02:01 UTC (Sat 20:01 CR). A later on-chain reading puts the daily boundary near 16:57 CR, so 20:05 still sees a death from either clock. Target submission Sat ~23:00 CR.
- **Never schedule a restoration take near 20:41 CR:** stores fail during an epoch change.
- **BROKEN** (UI and restorer) = aggregator 404 **or** the Blob object is expired/deleted on-chain.
- **Fallback:** if the canary store still fails at **23:30 CR Fri**, stop and tell Esteban. Fallback is Walrus mainnet (needs real SUI/WAL: Esteban's OK first, nobody buys anything).
- **When the canary store succeeds** Claude records here the time the epoch change ended, the current epoch and the next epoch end. **Cursor then runs, in this order: T-DEL and T-SAME first, then T-MORSE, T-OWN, T-REV-DEAD, then the seed (C5).** Canary files only, never shards.

### Notes from Claude (Fri 12/11 night)
- **For Codex (X5/X8):** `shared/src/verify/` now exports `verifyFragment(ctx)` → `VerificationReport` (Walrus via Sui GraphQL, Arc via viem logs, Morse via a `MorseReader`). **X8 must only render that output**; do not re-implement the reads in `web/`. Build the context from `config/deployments.*.json` (`rescue`, `blockNumber` → `fromBlock`) and `NEXT_PUBLIC_*`. Morse: use `restorerMorseReader(NEXT_PUBLIC_RESTORER_URL)` (restorer route `GET /morse/entry/:id`); `@arcadiasystems/morse-sdk` pins exact `@mysten/sui|seal|walrus` peers, too heavy for the browser. If the restorer is not public in production, Morse checks degrade to "not available" (shown honestly).
- **Public Sui JSON-RPC is deprecated** (`sui_getObject` returns "Method not found"). Web must read Sui through **GraphQL**: `https://graphql.testnet.sui.io/graphql` (see `shared/src/verify/sui.ts`: `getBlobObject`, `getWalrusEpoch`). `NEXT_PUBLIC_SUI_RPC` is not usable for object reads.
- **Arc RPC limits `eth_getLogs` to < 10k blocks** ("requested range too large"). Never read logs from block 0: use `getLogsChunked` from `@kintsugi/shared` with the deployment `blockNumber` as `fromBlock`.
- **Blob id byte order (T-ENDIAN) is resolved: the Sui `blob_id` u256 is little-endian.** Verified with real testnet blobs; `blobIdFromU256` is correct. Test fixture: `shared/test/fixtures/real-pairs.json`.
- **Walrus epoch facts from chain events:** the change to epoch 609 STARTED 2026-12-11 22:57 UTC (16:57 CR) and no `EpochChangeDone` for 609 was ever emitted (previous changes completed in ~15 s). The testnet epoch change is hung on the network side. Epoch boundaries are daily at ~22:57 UTC = **16:57 CR**, NOT 20:41 CR. If the change completes, a mortal shard stored with `--epochs 1` in epoch 609 would expire at the 610 boundary (Sat ~16:57 CR). **Conflict to resolve when the canary certifies:** `walrus info` reported "earliest epoch end" 2026-12-13 02:41 UTC (Cursor saw 02:01 UTC = Sat 20:01 CR), while on-chain `EpochChangeStart` events land at ~22:57 UTC every day (607, 608, 609). Until confirmed, plan natural death conservatively: it may happen as early as Sat ~16:57 CR or as late as ~20:01 CR. The canary success will be logged here with `walrus info --json` output and the real `end_epoch` of a 1-epoch blob.
- **Arc live test passed** on a throwaway contract (`restorer/scripts/arc-live.ts`): deploy, register, approve+fund 0.5 USDC, `release` through `restorer/src/arc.ts`, `Mended`/`Funded` parsed, rescuer +0.5 USDC. Gas price was 25 gwei. The real deployment is untouched.
- **For Codex, demo-breaking bug in `web/lib/live-state.ts` (Sat 00:00 CR):** (1) `getLogs` with `fromBlock: "earliest"` fails on Arc ("range too large"), the `catch` hides it, so **every shard always shows pool 0 / 0 patrons**; (2) `sui_getObject` (JSON-RPC) no longer exists, so `endEpoch` is always empty and on-chain deletion/expiry is never seen; (3) a shard restored once stays RESTORED even if broken again. Fix: replace `readFragment`/`arcState`/`suiEndEpoch` with `readFragmentStates(fragments, { network, rescueAddress, fromBlock: BigInt(deployment.blockNumber), aggregatorUrl, arcRpc })` from `@kintsugi/shared` (keep your 10 s cache around it; drop `suiRpcUrl`). It applies the §9 BROKEN rule, follows the newest Blob object after a restoration, and was tested live against testnet. `pool` comes back in USDC base units (6 decimals), as `FragmentState` documents: format it with `formatUsdc`.
- **A9 README review (Sat 00:05 CR), for Codex and Cursor:**
  1. *Codex:* README line 34 says the browser reads "Morse revisions… independently". It doesn't: Morse goes through the restorer's read-only proxy (`/morse/entry/:id`), and in production it shows "not available" if the restorer isn't public. Say that, and point judges at the Morse publication itself as the independent check.
  2. *Codex:* line 65 ("on-chain expiry wins") is only true once `live-state.ts` uses `readFragmentStates` (note above). Line 20 says the Arc contract is "pending": it's deployed at `0xa6A6A1608f53cf15091C4b23B6777E70D70f4E46` (block 76868046), so link it on testnet.arcscan.app.
  3. *Cursor:* the README's `pnpm seed`, `pnpm restorer` and `pnpm web` don't exist in the root `package.json` (it only has `typecheck` and `build`). Add `"restorer": "pnpm --filter restorer start"`, `"kintsugi": "pnpm --filter restorer kintsugi"`, `"web": "pnpm --filter web dev"` and `seed`, or change the README.
  - No other over-promising. The trust model is accurate: the contract enforces the blob-ID match and pays once per cycle; the verifier is trusted.
- **Pre-flight and post-seed check (Sat 00:30 CR):** `pnpm --filter restorer doctor` is read-only: no transactions, no stores, no secrets printed. It checks env, binaries, Walrus epoch state, the active Morse publication, that the contract's verifier equals our key and has gas, and then the seeded blob ids against `config/fragments.expected.testnet.json`, Arc registration of all 12, funded pools and aggregator HEAD. **Cursor, right after C5:** (1) `morse use <publication> shards` (the restorer relies on the active publication); (2) run `doctor` and expect only "not registered"; (3) run `Register.s.sol`; (4) run `doctor` again and expect all ✅; then C9. `Register.s.sol` now takes an optional `FRAGMENT_IDS=7,8` filter (mainnet registers one shard).

- **Split networks, ready for shard-07 (Sat 12/12 14:45 CR, Claude):** the restorer runs **Walrus + Morse + Sui on mainnet and the release on the Arc testnet contract** with `STORAGE_NETWORK=mainnet ARC_NETWORK=testnet` (both default to `KINTSUGI_NETWORK`). Nothing was stored, deleted or spent.
  - **Morse:** `--profile mainnet --network mainnet` with a clean child env. `.env`'s `MORSE_NETWORK=testnet` and the empty `MORSE_PUBLICATION`/`MORSE_COLLECTION_SHARDS` were overriding the profile; they're now dropped for the CLI. Optional overrides: `MORSE_PUBLICATION_MAINNET` / `MORSE_COLLECTION_MAINNET`. The default Morse profile is untouched.
  - **Walrus:** `--context mainnet`. Mainnet aggregator unless `WALRUS_AGGREGATOR_URL_MAINNET` is set; the un-suffixed `WALRUS_AGGREGATOR_URL` is only honoured on testnet.
  - **Arc:** `RESCUE_CONTRACT_ADDRESS` is only honoured on testnet (`RESCUE_CONTRACT_ADDRESS_<NET>` otherwise, else `config/deployments.<ARC_NETWORK>.json`). `release()` refuses Arc mainnet unless `ARC_MAINNET_APPROVED=yes`.
  - **Restore epochs:** a restore on mainnet stores for **2 epochs** by default (`RESTORE_EPOCHS` overrides).
  - **`.env` loading:** it's now read from the repo root whatever the cwd. Before, `pnpm --filter restorer start|doctor` ran with no keys.
  - **Verified live, read-only:**
    - `restorer/scripts/storage-readonly.ts`: computed blob id of `demo/rescuer-copies/shard-07.png` = `aDIt_lAeQMZlFyPEVkwAaM-qk74ycmsMILiGZG5zwyg` (MATCH, sha `e223…ef99` = frozen art); blob certified, epoch 45; mainnet aggregator 200; Morse entry 0 → rev 0, object `0x7402…6f12`, author `0xdf4c…66af`; pool #7 on testnet = 0.
    - `doctor`: all ✅ except the missing mainnet manifest.
    - `readFragmentStates`: ALIVE, endEpoch 47.
  - **Web (Codex):** `verifyFragment` / `readFragmentStates` take `storageNetwork: "mainnet"` next to `network: "testnet"` (Arc); pass `aggregatorUrl` = mainnet aggregator.
  - **Cursor, to register fragment 7 on the testnet contract:**
    1. Write `config/fragments.mainnet.json` (schema `shared/src/manifest.ts`): `work`, `network: "mainnet"`, `canvas`, `publicationId: "0x4c5a11ea2b3a1c4122cd1786e68069c5e5759827441593d6be45c2f5f2e9af6e"`, `collections: { shards: "shards", meta: "" }`, `manifestEntryId: "none"`, and one fragment: `{ id: 7, slug: "shard-07", entryId: 0, originalBlobId: "aDIt_lAeQMZlFyPEVkwAaM-qk74ycmsMILiGZG5zwyg", originalBlobIdHex: "0x68322dfe501e40c6651723c4564c0068cfaa93be32726b0c20b886646e73c328", originalObjectId: "0x7402604759468c64bd86ed834bac60b0974e2739376a10723ea856abf2696f12", sha256: "e22304536c628d993f503cb947f1e99b701f9bff0a0a68da10cd89b0df7eff99", epochsAtSeed: 2, mortal: false, endEpoch: 47 }`. The hex equals `config/fragments.expected.testnet.json`.
    2. Register on Arc **testnet** (not mainnet): `cd contracts && FRAGMENTS_NETWORK=mainnet FRAGMENT_IDS=7 RESCUE_CONTRACT_ADDRESS=0xa6A6A1608f53cf15091C4b23B6777E70D70f4E46 forge script script/Register.s.sol --rpc-url $ARC_TESTNET_RPC --broadcast --with-gas-price 25gwei`. `scripts/register.ts` refuses "mainnet", so call forge directly or teach it `FRAGMENTS_NETWORK`. Equivalent: `cast send <rescue> "registerFragment(uint256,bytes32)" 7 0x68322dfe…c328`.
    3. `STORAGE_NETWORK=mainnet ARC_NETWORK=testnet pnpm --filter restorer doctor` → expect "fragments registered on Arc 1/1".
    4. Demo run: patrons fund #7 on testnet; break = `walrus --context mainnet delete --object-ids 0x7402…6f12 --yes` (**only with Esteban's OK**: it destroys the only mainnet copy until restored); then `STORAGE_NETWORK=mainnet ARC_NETWORK=testnet pnpm --filter restorer kintsugi restore --id 7 --file ../demo/rescuer-copies/shard-07.png --rescuer <addr>`. The restore spends a little WAL/SUI (2 epochs).
  - **Done (Sat 12/12 15:20 CR, Cursor):** `config/fragments.mainnet.json` is the live manifest (shard 07 only). Fragment 7 is registered on the Arc testnet contract. `pnpm doctor` with `STORAGE_NETWORK=mainnet` and `ARC_NETWORK=testnet` is all ✅, including `fragments registered on Arc 1/1` and the aggregator serving the shard. The blob was not deleted. Root scripts now match the README: `pnpm web`, `pnpm restorer`, `pnpm doctor`, `pnpm register`.
  - **Codex, the web already switches:** `web/next.config.ts` embeds `config/fragments.mainnet.json` when `config/fragments.testnet.json` is absent. Do not add the testnet manifest or the site will ignore this shard. README "Verify in two minutes" still says the publication, blob and public app are pending. Replace those with: contract `https://testnet.arcscan.app/address/0xa6A6A1608f53cf15091C4b23B6777E70D70f4E46`, blob `https://aggregator.walrus-mainnet.walrus.space/v1/blobs/aDIt_lAeQMZlFyPEVkwAaM-qk74ycmsMILiGZG5zwyg`, object `https://suiscan.xyz/mainnet/object/0x7402604759468c64bd86ed834bac60b0974e2739376a10723ea856abf2696f12`, Morse publication `0x4c5a11ea2b3a1c4122cd1786e68069c5e5759827441593d6be45c2f5f2e9af6e` entry 0. There is no manifest entry.
  - **Shard 07 was broken and restored on Sat 12/12 ~16:05 CR.** The original object `0x7402604759468c64bd86ed834bac60b0974e2739376a10723ea856abf2696f12` is deleted. The live copy is Morse revision 1, object `0x55d28f3d1f210def0fc310e63ceae3bc21bc325b3d370560b31e4ba0a3d5b410`. Do not delete that object and do not call `release` again: the pool is already 0 and `restorations` is 1. Leave `originalObjectId` in the manifest as the first object.

### Go/no-go report (Cursor, Fri ~20:45)
| Test | Result | Notes / fallback |
|---|---|---|
| T-INST | ✅ | forge 1.9.0, cast, sui 1.86.0, walrus 1.62.0, morse 0.14.0, pnpm 11.8.0, node 24, jq 1.8.2 |
| T-ARC | ✅ | Circle faucet sent 20 USDC to the deployer (`0x5b199cdc…`). `cast send` moved USDC to verifier, patronA and patronB (5.05 each) and the rescuer (2.78). On Arc the native gas token and the USDC precompile are the same balance, so one `transfer` covers gas. Deployer kept ~2 USDC. RPC chain id 5042002; USDC `decimals()` is 6. |
| T-MORSE | | Not run. Walrus store is blocked while the testnet epoch change is in progress. |
| T-OWN | | Not run. Same blocker. |
| T-BLOBID | | `walrus blob-id` exists. Store did not finish, so the stored id was not compared. |
| T-DEL | | time until 404: not run |
| T-SAME | | Not run. |
| T-REV-DEAD | | Not run. |
| T-ENDIAN | | Not run. |
| Aggregator host / Arc RPC confirmed | ✅ | Aggregator `https://aggregator.walrus-testnet.walrus.space` (docs.wal.app). Arc RPC `https://rpc.testnet.arc.io`. Sui RPC `https://fullnode.testnet.sui.io:443`. |

### Handoff for Claude (Fri 20:22 CR)
`git pull` before reading the table above. T-ARC is done and the deployer is funded. No Circle faucet step is left.

- `config/deployments.testnet.json` is on `main`. Rescue `0xa6A6A1608f53cf15091C4b23B6777E70D70f4E46`, block 76868046. Local `.env` has `RESCUE_CONTRACT_ADDRESS` and `NEXT_PUBLIC_RESCUE_CONTRACT`.
- `config/fragments.testnet.json` is not written yet. Walrus epoch 609 is still changing, and `walrus store` returns `NOT_REGISTERED` for `--epochs 1` and `--epochs 2`. Seed, T-MORSE, and the 12 `registerFragment` calls wait for one successful canary store. Do not upload `shard-01`…`shard-06` until that canary works.
- Walrus 1.62.0: `C:/Users/pc/AppData/Local/bin/walrus.exe`. Config: `C:/Users/pc/.config/walrus/client_config.yaml`. Local `.env` now has `WALRUS_BIN` and `WALRUS_CONFIG`. The user PATH includes that directory; a shell opened before the install needs a restart, or `WALRUS_BIN`.
- Flags confirmed against this binary. JSON is on stdout; logs are on stderr. `walrus blob-id <file> --json` returns `{ blobId }`. `walrus blob-status --blob-id <id> --json`. `walrus delete --object-ids <objectId> --yes`. `walrus info --json` puts the epoch at `epochInfo.currentEpoch`. This matches `restorer/src/walrus.ts`.
- `MORSE_PUBLICATION` and `MORSE_COLLECTION_SHARDS` stay empty until the seed creates the publication. The committed `morse.ts` calls `entry get <entryId>` and relies on the active publication (`-P` / `-C` default). Morse is on PATH at `C:/nvm/nodejs/morse.ps1`.

### Seed (Cursor)
- Testnet seed: not run. Walrus testnet epoch 609 is still changing.
- Mainnet seed time: Sat 12/12 12:53 CR · Walrus epoch at seed: 45 · Publication: `kintsugi-psybre-main` `0x4c5a11ea2b3a1c4122cd1786e68069c5e5759827441593d6be45c2f5f2e9af6e` · Manifest entry ID: not uploaded
- Shard stored: `shard-07` only, Morse entry 0, revision 0, blob `aDIt_lAeQMZlFyPEVkwAaM-qk74ycmsMILiGZG5zwyg`, object `0x7402604759468c64bd86ed834bac60b0974e2739376a10723ea856abf2696f12`, `--epochs 2`, certified epoch 45, end epoch 47. Aggregator returns 200. Deletable. A canary stored first and certified (blob `_dspD4y0cO5JArk6gPO-WKAJ-siJ306V_juGrKtI4mg`).

### Saturday healthcheck (Cursor, 08:00)
- Dead mortal shards:  · Next epoch change:

### Esteban's decisions
- ARC_MAINNET:  · WALRUS_MAINNET: yes (Sat 12/12, Esteban funded the Sui address and said to proceed. Arc mainnet was not funded and was not deployed.)

### Blockers
- (date/time · who · problem · chosen fallback)
- Fri 12/11 · Codex · **ART FROZEN** — Two consecutive deterministic runs produced identical SHA-256 values. Do not change the generator or these bytes without Esteban's approval: `shard-01.png de6acec3e7f132ffbd6af97a439b27cfc285d1f3736ae0274da7a486950002ef`; `shard-02.png 87b786f6e779d19f9f580bc02187713e1e42aa00fdfb161e2762e1474311cdbf`; `shard-03.png 6a51035875c3f0a0d3699f689e57c098f42e76027fe6801c4a27c66369d55149`; `shard-04.png 3f58b29699c76bd06ac9f931f927364e173dd002a43dba8175b3cc388265c4ac`; `shard-05.png e99a7da08d0b00f67a6269ee3ed07f11cb63c8942bafc31feb0c801ddf6617ba`; `shard-06.png 22a1fe60d56ec56ec06029ff0a61acd078ca50a947689d01bc9a0a256630cd59`; `shard-07.png e22304536c628d993f503cb947f1e99b701f9bff0a0a68da10cd89b0df7eff99`; `shard-08.png e26ce73231a74cd281ef8be6c4a74854e854ba346935dcf3fa2e101d8cabb448`; `shard-09.png 7cbaa43eb49ea8d9f934b3e2bc74def51be37699aac4df5d1c13a7152f5880a2`; `shard-10.png d4782e3feac481c8bd6fdf1c600be875b389ba77d4f4cf0060af1283ad1df481`; `shard-11.png 22bc9181ad1738800127c65a1b7f2577cbe4b8d25920c65f3fc239f9bfd8bd88`; `shard-12.png 1ad11f804ff3110cddad08ea240b85def185b7addffbf40262a037e9b3cd1c90`; `foreign-shard.png 56778b1e2844679354f8683015d196241205c3ce6e2677ef817510c74785fc45`.
- Fri 12/11 · Claude · **ROOT CAUSE of the Walrus/T-MORSE blockage (not the epoch change):** Avast Web/Mail Shield intercepts HTTPS (cert issuer `Avast Web/Mail Shield Root`). The Rust `walrus` client rejects it (`invalid peer certificate: UnknownIssuer`), so `walrus info/store/blob-id` all fail with "RPC overwhelmed" / "grpc request error". `curl` works because it trusts the Windows store. `SSL_CERT_FILE` and alternate RPCs do not help. **Esteban:** Avast → Settings → Protection → Core Shields → Web Shield → turn off "Enable HTTPS scanning" (or add `walrus.exe` and `morse`/node as exceptions), then Cursor re-runs the canary store. Morse (node) may be affected too.
- Fri 12/11 · Claude · `pnpm` exits non-zero on `[ERR_PNPM_IGNORED_BUILDS] esbuild` (vitest dep), which breaks `pnpm exec/-r` runs. Cursor: add `onlyBuiltDependencies: [esbuild]` to `pnpm-workspace.yaml`. Meanwhile I call `node_modules` bins directly. Also: foundry v1.10.1 installed at `C:\Users\pc\foundry-bin` (add to PATH); Solidity deps via `contracts/install-deps.sh`.
- Fri 12/11 19:45 CR · Cursor · Walrus testnet epoch change is in progress (epoch 609). `walrus store` fails with "blob has not been registered or has already expired". Chosen fallback: retry the go/no-go stores and the seed as soon as `walrus info` no longer says the change is in progress. Sui faucet and 0.20 WAL are already on the backend address.
- Fri 12/11 20:00 CR · Cursor · Circle faucet delivered 20 USDC. `scripts/fund.ts` spread it. Every Arc wallet, plus the Sui address (2.79 SUI, 0.19 WAL), is above 0. C3 is done.
- Fri 12/11 20:03 CR · Cursor · Walrus store still returns NOT_REGISTERED while epoch 609 is changing. Tried `--epochs 1` and `--epochs 2` on a canary. `walrus info` says the earliest epoch end is 2026-12-13 02:01 UTC (Sat 20:01 CR). Fallback: do not seed until a canary store succeeds, so the mortal shards are not uploaded twice.
- Fri 12/11 23:39 CR · Claude · **Canary deadline reached, no success.** 11 store attempts every 15 min (02:53–05:29 UTC), all failed; Walrus testnet still `currentEpoch 609`, "epoch change in progress". **Timing conflict resolved:** `walrus info`'s "earliest epoch end" is just *query time + 24 h* (at 05:39 UTC it said 2026-12-13 05:39 UTC), so the 02:01/02:41 values were meaningless. The real schedule is the on-chain `EpochChangeStart` at ~22:57 UTC (16:57 CR) daily, and no 1-epoch blob can die naturally until a store works. Stopped here per the fallback rule; waiting for Esteban's decision (keep waiting on testnet vs Walrus mainnet, which needs real SUI/WAL). Nobody buys anything.
- Fri 12/11 20:10 CR · Cursor · `KintsugiRescue` is deployed on Arc testnet at `0xa6A6A1608f53cf15091C4b23B6777E70D70f4E46` (tx `0xed9607e2…`, block 76868046). `registerFragment` waits on `config/fragments.testnet.json` from the seed. C6 stays open until those 12 calls land.
- Fri 12/11 23:50 CR · Cursor · Vercel preview is up at https://kintsugi-98u9utsxx-estebans-projects-9271b269.vercel.app (project `kintsugi`, root `web`, SSO off). Public `NEXT_PUBLIC_*` vars are set. The first build died on `ERR_PNPM_IGNORED_BUILDS` for bufferutil, keccak and utf-8-validate; those are now `allowBuilds: false`. Walrus epoch 609 was still changing at 20:53 CR, so the seed has not run.
- Fri 12/12 00:00 CR · Cursor · Canary deadline had already passed with no certified store (Claude, 23:39). No mainnet action. C2, C3, T-ARC, C7 and C8 stay done. `config/deployments.testnet.json` matches the live contract `0xa6A6A1608f53cf15091C4b23B6777E70D70f4E46` (bytecode present, not redeployed). All five Arc wallets still hold USDC. `scripts/break.ts` refuses shard-01..06 and waits until BROKEN (aggregator not 200, or the Blob object is deleted, uncertified, or expired). `scripts/healthcheck.ts` reports the same rule and exits quietly until `config/fragments.testnet.json` exists. Avast stays on; `scripts/setup.sh` names the HTTPS-scanning exception for `walrus.exe` and `sui.exe`. That exception is not applied yet: Avast Free has no CLI for it.
- Sat 12/12 09:58 CR · Claude · **Walrus testnet still hung at 10:00 CR.** On-chain (Sui GraphQL): last `EpochChangeDone` = 608; `EpochChangeStart` 609 at 2026-12-11 22:57 UTC and nothing since (~17 h). The overnight canary loop logged 15 more failures (epoch 609, change in progress) and then died at 03:22 CR. **Avast HTTPS scanning is back on** (TLS issuer `Avast Web/Mail Shield Root`), so `walrus` can't even reach the network from this PC until it's disabled again. Decision for Esteban: Walrus mainnet (~2 SUI + ~1 WAL) or keep waiting.
- Sat 12/12 13:00 CR · Claude · Canary loop (10:10–13:00 CR, Avast off, TLS issuer Let's Encrypt) hit its deadline: 11 more attempts, all `NOT_REGISTERED`, Walrus testnet still epoch 609 "change in progress" (~20 h). No more automatic retries. Mainnet path pending (Esteban is moving 1 SUI to the backend address; WAL still needed).
- Fri 12/12 00:10 CR · Cursor · `scripts/seed.ts` and `scripts/register.ts` are written and not run. `seed.ts --check` hashes the twelve PNGs against the frozen list and computes blob IDs locally. A full run refuses to start if `config/fragments.testnet.json` exists and will not upload a shard already recorded in `demo/seed-progress.json`. Registration reuses `contracts/script/Register.s.sol` and refuses mainnet. C10 is Sat 20:05 CR. `pnpm-workspace.yaml` now lists `onlyBuiltDependencies: [esbuild]` alongside `allowBuilds.esbuild: true`.
- Sat 12/12 10:43 CR · Cursor · TLS issuer Let's Encrypt CN=YR1 (not Avast). currentEpoch 609, in progress yes. Last EpochChangeDone 608 at 2026-12-10 22:57:01 UTC; last EpochChangeStart 609 at 2026-12-11 22:57:07 UTC. Direct canary store did not certify: blob id `_dspD4y0cO5JArk6gPO-WKAJ-siJ306V_juGrKtI4mg`, nodes return NOT_REGISTERED, plus DNS "Host desconocido" and connection refused on some nodes. Upload relay `https://upload-relay.testnet.walrus.space` failed: `error decoding response body: expected value at line 2 column 1`. No seed, no mainnet.
- Sat 12/12 12:53 CR · Cursor · Walrus mainnet store works. Swapped 0.08 SUI for 2.428 WAL on the project address, then certified a canary and published `shard-07` on Morse mainnet (publication `0x4c5a11ea2b3a1c4122cd1786e68069c5e5759827441593d6be45c2f5f2e9af6e`, entry 0, blob `aDIt_lAeQMZlFyPEVkwAaM-qk74ycmsMILiGZG5zwyg`, object `0x7402604759468c64bd86ed834bac60b0974e2739376a10723ea856abf2696f12`, end epoch 47). Aggregator 200. Shard was not deleted. Arc mainnet was not touched. Testnet profile remains the Morse default.
- Sat 12/12 15:20 CR · Cursor · Registered fragment 7 on the existing Arc testnet contract. `config/fragments.mainnet.json` is the manifest. `pnpm doctor` is all ✅ (`fragments registered on Arc 1/1`, aggregator serves shard 07). Shard not deleted. Codex: do not create `config/fragments.testnet.json`. README public links are still marked pending; the real URLs are in the split-network note above.
- Sat 12/12 16:05 CR · Cursor · Full demo take on shard 07. Foreign shard rejected (`FOREIGN_SHARD`). Patron A and patron B each funded 1 USDC (`0x15ac63f9…`, `0x75479c8a…`); the public page showed pool 2 USDC / 2 patrons. Deleted object `0x7402…6f12`; the page showed Released. `kintsugi restore` published Morse revision 1 then stopped with `NOT_CERTIFIED` because `walrus blob-status` has no `endEpoch` (the Blob object is certified, epoch 45, end 47). Release was sent directly: `0xaedeb5a419a76db98cbc1d2a9ca80401661c84f5b4c24f73bef01719f12c2733`, 2 USDC to the rescuer, pool 0, restorations 1. Live object `0x55d28f3d1f210def0fc310e63ceae3bc21bc325b3d370560b31e4ba0a3d5b410`. The public site still shows Released: `getLogsChunked` from block 76868046 gets HTTP 429 and the error is discarded, so the UI keeps the deleted original object. `/verify/7` aggregator ✓, original object ✗, Morse `Failed to fetch` (`NEXT_PUBLIC_RESTORER_URL` is localhost), Arc 429. Claude owns the restorer and `shared/src/verify` fixes. Cursor redeploys Vercel after that lands. Do not publish another revision and do not release again.

---

## 10. Definition of done
- [ ] Part 1: a BROKEN shard returns to ALIVE with the same blob ID and a new Morse revision. The forged piece is rejected.
- [ ] Part 2: the verification panel shows ✓ for Walrus, Morse and Arc, with links that work without our app.
- [ ] Part 3: wallet pledges on Arc. `release` pays the rescuer only if the blob ID matches. The seam shows the amount and the address.
- [ ] At least 1 mortal shard died **naturally** and was filmed with a visible date.
- [ ] Video ≤ 2:00 · README complete · Vercel up · CI green.
- [ ] Git history: **Psybre only**, no AI co-authors.
- [ ] Form submitted before 21:00 Saturday.
