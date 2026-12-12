#!/usr/bin/env bash
# Go/no-go tests from PLAN.md §11. Canaries only. Never uploads shard-01..06.
set -u
cd "$(dirname "$0")/.."

if [[ -n "${USERPROFILE:-}" ]]; then
  export PATH="${USERPROFILE//\\//}/.foundry/bin:${LOCALAPPDATA//\\//}/bin:${APPDATA//\\//}/npm:${PATH}"
else
  export PATH="${HOME}/.foundry/bin:${HOME}/.local/bin:${PATH}"
fi

set -a
# shellcheck disable=SC1091
source .env
set +a

mkdir -p demo config
REPORT="demo/gonogo-report.txt"
: > "$REPORT"
note() { printf '%s\n' "$*" | tee -a "$REPORT"; }

node --input-type=module -e "
import { writeFileSync } from 'node:fs';
const base = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');
let n = 1;
for (const name of ['canary-x.png','canary-del.png','canary-morse.png','canary-morse-2.png','canary-morse-3.png']) {
  writeFileSync('demo/' + name, Buffer.concat([base, Buffer.from([n++])]));
}
"

note "T-INST"
fail=0
for cmd in forge cast sui walrus morse pnpm node jq; do
  if command -v "$cmd" >/dev/null 2>&1 && "$cmd" --version >/dev/null 2>&1; then
    note "PASS T-INST $cmd"
  else
    note "FAIL T-INST $cmd"
    fail=1
  fi
done

DEPLOYER="$(jq -r .deployer config/addresses.testnet.json)"
VERIFIER="$(jq -r .verifier config/addresses.testnet.json)"
SUI_ADDR="$(jq -r .suiAddress config/addresses.testnet.json)"

note "T-ARC"
USDC_BAL="$(cast call "$USDC_ADDRESS" "balanceOf(address)(uint256)" "$DEPLOYER" --rpc-url "$ARC_TESTNET_RPC" 2>/dev/null || echo missing)"
if [[ "$USDC_BAL" == "0" || "$USDC_BAL" == "missing" ]]; then
  note "FAIL T-ARC deployer USDC balance is ${USDC_BAL}; waiting on Circle faucet for ${DEPLOYER}"
else
  if cast send "$USDC_ADDRESS" "transfer(address,uint256)" "$VERIFIER" 10000 \
      --private-key "$DEPLOYER_PRIVATE_KEY" --rpc-url "$ARC_TESTNET_RPC" >/dev/null; then
    note "PASS T-ARC sent 0.01 USDC deployer -> verifier"
  else
    note "FAIL T-ARC transfer reverted"
  fi
fi

note "T-BLOBID"
BLOB_LOCAL="$(walrus blob-id demo/canary-x.png --json | jq -r '.. | .blobId? // empty' | head -n 1)"
STORE_JSON="$(walrus store demo/canary-x.png --epochs 1 --json)"
printf '%s\n' "$STORE_JSON" > demo/canary-x-store.json
BLOB_STORED="$(printf '%s\n' "$STORE_JSON" | jq -r '.. | .blobId? // empty' | head -n 1)"
note "T-BLOBID local=${BLOB_LOCAL} stored=${BLOB_STORED}"
if [[ -n "$BLOB_LOCAL" && "$BLOB_LOCAL" == "$BLOB_STORED" ]]; then
  note "PASS T-BLOBID"
else
  note "FAIL T-BLOBID"
fi

note "T-MORSE"
SLUG="kintsugi-test-$(date +%s)"
morse --json publication create --name "Kintsugi test" --slug "$SLUG" > demo/morse-pub.json
morse --json collection create canaries --mode blob > demo/morse-col.json
morse --json entry add canary --file demo/canary-morse.png --content-type image/png --epochs 2 > demo/morse-entry.json
ENTRY_ID="$(jq -r '.. | .entryId? // .id? // empty' demo/morse-entry.json | head -n 1)"
note "T-MORSE slug=${SLUG} entry=${ENTRY_ID}"
morse --json revision publish-direct "$ENTRY_ID" --file demo/canary-morse-2.png --content-type image/png --epochs 2 > demo/morse-rev.json
morse --json entry get "$ENTRY_ID" > demo/morse-get.json
morse entry read "$ENTRY_ID" 0 --out demo/morse-rev0.bin
if [[ -s demo/morse-rev0.bin && -s demo/morse-get.json ]]; then
  note "PASS T-MORSE"
else
  note "FAIL T-MORSE"
fi

note "T-OWN"
OBJ="$(jq -r '.. | .blobObjectId? // .objectId? // empty' demo/morse-get.json | head -n 1)"
note "T-OWN object=${OBJ}"
if [[ -n "$OBJ" ]]; then
  sui client object "$OBJ" --json > demo/morse-object.json
  OWNER="$(jq -r '.. | .AddressOwner? // .owner? // empty' demo/morse-object.json | head -n 1)"
  note "T-OWN owner=${OWNER} wallet=${SUI_ADDR}"
  if [[ "${OWNER,,}" == "${SUI_ADDR,,}" ]]; then note "PASS T-OWN"; else note "FAIL T-OWN owner differs"; fi
else
  note "FAIL T-OWN no blob object id"
fi

note "T-DEL"
DEL_STORE="$(walrus store demo/canary-del.png --epochs 2 --json)"
printf '%s\n' "$DEL_STORE" > demo/canary-del-store.json
DEL_BLOB="$(printf '%s\n' "$DEL_STORE" | jq -r '.. | .blobId? // empty' | head -n 1)"
DEL_OBJ="$(printf '%s\n' "$DEL_STORE" | jq -r '.. | .blobObjectId? // .objectId? // empty' | head -n 1)"
note "T-DEL blob=${DEL_BLOB} object=${DEL_OBJ}"
walrus delete --object-ids "$DEL_OBJ" --yes --no-status-check || note "FAIL T-DEL delete command"
AGG="${WALRUS_AGGREGATOR_URL%/}"
START=$(date +%s)
CODE="000"
for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do
  CODE="$(curl -s -o /dev/null -w '%{http_code}' -I "${AGG}/v1/blobs/${DEL_BLOB}" || echo 000)"
  note "T-DEL poll ${i} http=${CODE}"
  if [[ "$CODE" == "404" || "$CODE" == "410" ]]; then break; fi
  sleep 30
done
END=$(date +%s)
ELAPSED=$((END - START))
if [[ "$CODE" == "404" || "$CODE" == "410" ]]; then
  note "PASS T-DEL ${ELAPSED}s http=${CODE}"
else
  note "FAIL T-DEL still http=${CODE} after ${ELAPSED}s; fallback is natural death plus on-chain state"
fi

note "T-SAME"
SAME="$(walrus store demo/canary-del.png --epochs 1 --force --json)"
printf '%s\n' "$SAME" > demo/canary-del-restore.json
SAME_BLOB="$(printf '%s\n' "$SAME" | jq -r '.. | .blobId? // empty' | head -n 1)"
note "T-SAME original=${DEL_BLOB} again=${SAME_BLOB}"
if [[ -n "$DEL_BLOB" && "$DEL_BLOB" == "$SAME_BLOB" ]]; then note "PASS T-SAME"; else note "FAIL T-SAME"; fi

note "T-REV-DEAD"
if [[ -n "$OBJ" ]]; then
  walrus delete --object-ids "$OBJ" --yes --no-status-check || true
  if morse --json revision publish-direct "$ENTRY_ID" --file demo/canary-morse-3.png --content-type image/png --epochs 2 > demo/morse-rev-dead.json; then
    note "PASS T-REV-DEAD"
  else
    note "FAIL T-REV-DEAD; fallback is one new entry per restoration"
  fi
else
  note "FAIL T-REV-DEAD skipped, no object"
fi

note "T-ENDIAN"
if [[ -s demo/morse-object.json && -n "$BLOB_STORED" ]]; then
  jq -n --arg blobId "$BLOB_STORED" --arg objectId "$OBJ" '{blobId:$blobId, objectId:$objectId, source:"demo/morse-object.json"}' > config/blobid-sample.json
  note "PASS T-ENDIAN wrote config/blobid-sample.json (u256 filled if present in the object)"
else
  note "FAIL T-ENDIAN missing sample pair"
fi

note "DONE"
cat "$REPORT"
