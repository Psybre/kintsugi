# Mainnet bonus: readiness and exact steps

> **Status (12 December 2026):** the Walrus + Morse mainnet half was executed. Shard 07 was published on Morse
> mainnet, its storage object was deleted, and it was restored as revision 1 with the same blob ID (see the README,
> section 3). The Arc half ran on the **testnet** contract. Arc mainnet was **not** deployed. The steps below are kept
> as the plan for that remaining part, which spends real USDC and needs explicit approval.

## What the bonus proves

1. **Arc mainnet:** a real `KintsugiRescue` on chain 5042, one registered shard, a real 1 USDC pledge and a real `release`
   that only pays because the restored blob ID equals the original.
2. **Walrus + Morse mainnet (optional, separate OK):** one shard published on Morse mainnet, broken by deleting its
   blob, then restored with a new Morse revision and the same blob ID.

Natural death is **not** possible on mainnet for the demo: Walrus mainnet epochs last 2 weeks. The mainnet proof uses
the on-demand break (delete), which is the primary demo path anyway.

## Verified network facts

| Item | Value | Source |
|---|---|---|
| Arc mainnet chain ID | 5042 | docs.arc.io/arc/references/connect-to-arc |
| Arc mainnet RPC | `https://rpc.mainnet.arc.io` (load-balanced; may return `-32014` near head: retry with backoff) | docs.arc.io/arc/references/rpc-endpoints |
| Arc mainnet explorer | `https://explorer.arc.io` | docs.arc.io/arc/references/connect-to-arc |
| USDC (ERC-20, 6 decimals) | `0x3600000000000000000000000000000000000000` | docs.arc.io/arc/references/contract-addresses |
| Gas | Paid in native USDC (18-decimal view of the same balance). Base fee floor 20 gwei; `maxFeePerGas` below 20 gwei is silently dropped | docs.arc.io/arc/references/gas-and-fees, evm-differences |
| `eth_getLogs` | max 10,000 blocks per request (`-32012`); our readers chunk at 2,000 | docs.arc.io/arc/references/rpc-endpoints |
| Walrus mainnet aggregator | `https://aggregator.walrus-mainnet.walrus.space` | docs.wal.app/docs/network-reference |
| Walrus mainnet publisher | **none public**; the CLI stores directly to storage nodes (or use `https://upload-relay.mainnet.walrus.space`) | docs.wal.app/docs/network-reference |
| Walrus mainnet epoch | 2 weeks; max 53 epochs ahead | docs.wal.app |
| WAL on mainnet | `walrus get-wal` is testnet-only. WAL must be bought (exchange/DEX); not documented by Walrus | docs.wal.app |
| Morse mainnet | live; public entries need no Seal credentials; select with `--network mainnet` or `MORSE_NETWORK=mainnet` | docs.morsecms.xyz/mainnet |

## Code is already switchable

- `KINTSUGI_NETWORK=mainnet` switches the restorer: Arc chain + `ARC_MAINNET_RPC`, Walrus mainnet aggregator
  (unless `WALRUS_AGGREGATOR_URL` is set), and `morse --network mainnet` (unless `MORSE_NETWORK` is set).
- `@kintsugi/shared` exports `arcMainnet`, `WALRUS_AGGREGATOR.mainnet`, `SUI_GRAPHQL.mainnet`, and
  `loadManifest("mainnet")` / `loadDeployment("mainnet")` read `config/*.mainnet.json`.
- `contracts/script/Register.s.sol` reads `config/fragments.$KINTSUGI_NETWORK.json`.
- `verifyFragment({ network: "mainnet", ... })` builds Arc explorer and Suiscan mainnet links.

## Exact steps

### A. Arc mainnet (needs `ARC_MAINNET: yes`)

Wallets: reuse the testnet deployer/verifier/patron/rescuer **addresses only if Esteban agrees**; otherwise generate
fresh mainnet keys (`cast wallet new`) into `.env` as `MAINNET_*`. Keys never leave `.env`.

1. Fund the deployer with ~2 USDC on Arc mainnet (Esteban, from his own wallet/exchange).
2. Send 0.10 USDC to the verifier (gas for `release`) and 1.10 USDC to patronA (pledge + gas).
3. Deploy:
   ```bash
   cd contracts
   ARC_MAINNET_RPC=https://rpc.mainnet.arc.io USDC_ADDRESS=0x3600000000000000000000000000000000000000 \
   VERIFIER=<verifier address> \
   forge script script/Deploy.s.sol --rpc-url $ARC_MAINNET_RPC --broadcast --with-gas-price 25gwei
   ```
   Write `config/deployments.mainnet.json` (`rescue`, `usdc`, `verifier`, `deployer`, `chainId: 5042`, `blockNumber`, `tx`).
4. Register **one** shard. If Walrus mainnet is approved, use the blob ID of the shard stored there (step B3);
   otherwise use a long-lived shard's **testnet** blob ID (the blob ID depends only on the bytes and the encoding,
   so it is identical on both networks: it is a content commitment either way).
   ```bash
   cast send $RESCUE "registerFragment(uint256,bytes32)" 7 <blobIdHex> --rpc-url $ARC_MAINNET_RPC --private-key $DEPLOYER_PK --gas-price 25gwei
   ```
   Or, when `config/fragments.mainnet.json` exists: `KINTSUGI_NETWORK=mainnet FRAGMENT_IDS=7 forge script script/Register.s.sol --rpc-url $ARC_MAINNET_RPC --broadcast --with-gas-price 25gwei` (simulated against testnet: registers only #7).
   Before any mainnet transaction, `KINTSUGI_NETWORK=mainnet pnpm --filter restorer doctor` (read-only) must show the verifier matches and has gas.
5. patronA: `approve(rescue, 1000000)` then `fund(7, 1000000)` (1 USDC).
6. Release with the verifier through the restorer (`KINTSUGI_NETWORK=mainnet pnpm kintsugi restore …`) when
   Walrus mainnet is used, or with `cast send … release(...)` passing the restored blob ID otherwise.
7. Link the `Mended` tx on `https://explorer.arc.io` in the README ("Mainnet proof").

### B. Walrus + Morse mainnet (needs `WALRUS_MAINNET: yes`)

1. Buy SUI and WAL (Esteban) and send them to the Sui address used by `MORSE_PRIVATE_KEY` (or a fresh mainnet key).
2. Configure: `morse config add mainnet --network mainnet` and a Walrus `mainnet` context (`client_config.yaml` already
   contains it; `walrus --context mainnet …`).
3. Estimate first, no spend: `walrus --context mainnet store art/out/shards/shard-07.png --epochs 2 --dry-run`.
4. `morse --network mainnet publication create --name "Kintsugi" --slug kintsugi-psybre-main`,
   `collection create shards --mode blob`, `entry add shard-07 --file art/out/shards/shard-07.png --content-type image/png --epochs 2`.
5. Break: `walrus --context mainnet delete --object-ids <blob object> --yes`; wait for the aggregator 404.
6. Restore: `KINTSUGI_NETWORK=mainnet pnpm kintsugi restore --id 7 --file demo/rescuer-copies/shard-07.png --rescuer <addr>`.
7. Record the Morse entry ID, the blob ID and both Sui object IDs in `config/fragments.mainnet.json`.

## Cost estimate

Gas figures come from the live testnet run of `restorer/scripts/arc-live.ts` (same bytecode). Arc gas is priced in
USDC: cost = gas × gas price × 10⁻¹⁸ USDC.

| Arc mainnet action | Gas (measured) | Cost at 20–25 gwei |
|---|---|---|
| Deploy `KintsugiRescue` | 857,130 | 0.017–0.021 USDC |
| `registerFragment` | 47,933 | ~0.001 USDC |
| `approve` + `fund` | 55,438 + 105,794 | ~0.004 USDC |
| `release` | ~70,000 (est.) | ~0.002 USDC |
| **Gas total** | | **< 0.05 USDC** |
| Pledge (goes to the rescuer, our own wallet) | | 1 USDC, recoverable |

If the base fee rises under load (max 20,000 gwei) costs scale linearly; still cents at 100× the floor.

| Walrus/Morse mainnet action | Estimate | Notes |
|---|---|---|
| Storage, one ~41 KB shard, 2 epochs (~4 weeks) ×2 (original + restored) | ≈ $0.005 in WAL | $0.023/GB/month on encoded size ≈ 4.5× + 64 MB fixed per blob (the fixed term dominates) |
| Walrus write fees | dynamic, in WAL | not documented as a number: read `walrus store --dry-run` |
| SUI gas | up to 3 txs per store + Morse publication/collection/entry/revision txs + 1 delete | not documented; budget generously |
| **Suggested budget** | **~2 SUI + ~1 WAL** | covers retries; most should remain unspent |

Total real-money exposure: **about 2 USDC on Arc** (1 recoverable) plus, if Walrus mainnet is approved, a small SUI/WAL
purchase (exchange minimums usually exceed what is consumed).

## Risks

- Walrus mainnet has no public publisher: stores go through the CLI to storage nodes (works) or the upload relay.
- `--epochs` defaults to 3 in Morse = 6 weeks on mainnet; pass `--epochs 2` explicitly.
- `maxFeePerGas` < 20 gwei is dropped silently on Arc: always pass `--with-gas-price 25gwei` / `--gas-price 25gwei`.
- Never register a shard before its blob ID is final (`registerFragment` is once-only; redeploy if needed).
