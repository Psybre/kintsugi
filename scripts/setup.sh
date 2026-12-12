#!/usr/bin/env bash
# Install and check the Kintsugi toolchain.
# Foundry, Sui CLI (testnet), Walrus CLI (testnet config), Morse CLI, pnpm, Node >= 20, jq.
# Safe to re-run. Does not print private keys or recovery phrases.
set -euo pipefail

SUI_TESTNET_RPC="https://fullnode.testnet.sui.io:443"
WALRUS_CONFIG_URL="https://docs.wal.app/setup/client_config.yaml"
MORSE_VERSION="0.14.0"
SUIUP_VERSION="v0.1.1"

log() { printf '==> %s\n' "$*"; }
die() { printf 'error: %s\n' "$*" >&2; exit 1; }

is_windows() {
  case "$(uname -s)" in
    MINGW*|MSYS*|CYGWIN*) return 0 ;;
    *) return 1 ;;
  esac
}

have() { command -v "$1" >/dev/null 2>&1; }

# Hide wallet bootstrap secrets if the Sui client creates a key on first use.
redact() { grep -viE 'secret|recovery|mnemonic|phrase|private key|suiprivkey|seed phrase' || true; }

if is_windows; then
  # Git Bash sets USERPROFILE and LOCALAPPDATA. Normalize backslashes for PATH.
  win_home="${USERPROFILE//\\//}"
  win_local="${LOCALAPPDATA//\\//}"
  win_roaming="${APPDATA//\\//}"
  export PATH="${win_home}/.foundry/bin:${win_local}/bin:${win_roaming}/npm:${PATH}"
  FOUNDRY_BIN="${win_home}/.foundry/bin"
  LOCAL_BIN="${win_local}/bin"
  WALRUS_DIR="${win_home}/.config/walrus"
  SUI_CLIENT="${win_home}/.sui/sui_config/client.yaml"
else
  export PATH="${HOME}/.foundry/bin:${HOME}/.local/bin:${PATH}"
  FOUNDRY_BIN="${HOME}/.foundry/bin"
  LOCAL_BIN="${HOME}/.local/bin"
  WALRUS_DIR="${HOME}/.config/walrus"
  SUI_CLIENT="${HOME}/.sui/sui_config/client.yaml"
fi
mkdir -p "${LOCAL_BIN}" "${FOUNDRY_BIN}"

if ! have node; then
  die "Node.js >= 20 is required. Install it from https://nodejs.org and re-run."
fi
node_major="$(node -p "process.versions.node.split('.')[0]")"
if [ "${node_major}" -lt 20 ]; then
  die "Node >= 20 is required (found $(node -v))."
fi

if ! have pnpm; then
  log "Installing pnpm"
  if have corepack; then
    corepack enable
    corepack prepare pnpm@11.8.0 --activate
  else
    npm install -g pnpm@11.8.0
  fi
fi

if ! have jq; then
  log "Installing jq"
  if is_windows; then
    curl -fsSL -o "${LOCAL_BIN}/jq.exe" \
      "https://github.com/jqlang/jq/releases/download/jq-1.8.2/jq-windows-amd64.exe"
  elif have brew; then
    brew install jq
  elif have apt-get; then
    sudo apt-get update && sudo apt-get install -y jq
  else
    die "Install jq, then re-run."
  fi
fi

if ! have forge || ! have cast; then
  log "Installing Foundry"
  if is_windows; then
    powershell.exe -NoProfile -Command "
      \$bin = Join-Path \$env:USERPROFILE '.foundry\bin'
      New-Item -ItemType Directory -Force -Path \$bin | Out-Null
      if (-not (Test-Path (Join-Path \$bin 'foundryup.exe'))) {
        Invoke-WebRequest 'https://github.com/foundry-rs/foundryup/releases/latest/download/foundryup_win32_amd64.exe' -OutFile (Join-Path \$bin 'foundryup.exe')
      }
      \$userPath = [Environment]::GetEnvironmentVariable('Path','User')
      if (\$userPath -notlike \"*\$bin*\") {
        [Environment]::SetEnvironmentVariable('Path', (\$userPath.TrimEnd(';') + ';' + \$bin), 'User')
      }
      & (Join-Path \$bin 'foundryup.exe')
    "
  else
    curl -L https://foundry.paradigm.xyz | bash
    "${FOUNDRY_BIN}/foundryup"
  fi
  export PATH="${FOUNDRY_BIN}:${PATH}"
fi

if ! have suiup; then
  log "Installing suiup ${SUIUP_VERSION}"
  if is_windows; then
    tmp="$(mktemp -d)"
    curl -fsSL -o "${tmp}/suiup.zip" \
      "https://github.com/MystenLabs/suiup/releases/download/${SUIUP_VERSION}/suiup-Windows-msvc-x86_64.zip"
    unzip -o "${tmp}/suiup.zip" -d "${LOCAL_BIN}"
    rm -rf "${tmp}"
  else
    curl -sSfL https://raw.githubusercontent.com/MystenLabs/suiup/main/install.sh | sh
    export PATH="${HOME}/.local/bin:${PATH}"
  fi
fi

if ! have sui; then
  log "Installing Sui CLI (testnet)"
  suiup install sui@testnet
fi
if ! have walrus; then
  log "Installing Walrus CLI"
  suiup install walrus
fi

log "Refreshing Walrus testnet client config"
mkdir -p "${WALRUS_DIR}"
curl -fsSL -A "Mozilla/5.0" "${WALRUS_CONFIG_URL}" -o "${WALRUS_DIR}/client_config.yaml"
grep -q "default_context: testnet" "${WALRUS_DIR}/client_config.yaml" \
  || die "Walrus config did not default to testnet."

if ! have morse; then
  log "Installing Morse CLI @${MORSE_VERSION}"
  npm install -g "@arcadiasystems/morse-cli@${MORSE_VERSION}"
fi
morse config add testnet --network testnet
morse config use testnet

if [ ! -f "${SUI_CLIENT}" ]; then
  log "Creating Sui client config (testnet). Recovery phrases are not printed."
  sui client -y new-env --alias testnet --rpc "${SUI_TESTNET_RPC}" 2>&1 | redact
fi
if ! sui client envs 2>/dev/null | grep -q "testnet"; then
  sui client new-env --alias testnet --rpc "${SUI_TESTNET_RPC}" 2>&1 | redact
fi
sui client switch --env testnet >/dev/null

if is_windows; then
  powershell.exe -NoProfile -Command "
    \$userPath = [Environment]::GetEnvironmentVariable('Path','User')
    foreach (\$dir in @((Join-Path \$env:USERPROFILE '.foundry\bin'), (Join-Path \$env:LOCALAPPDATA 'bin'))) {
      if (\$userPath -notlike \"*\$dir*\") { \$userPath = \$userPath.TrimEnd(';') + ';' + \$dir }
    }
    [Environment]::SetEnvironmentVariable('Path', \$userPath, 'User')
  " >/dev/null
fi

if is_windows; then
  # Avast Web Shield MITM uses "Avast Web/Mail Shield Root". The Rust CLIs reject it.
  # Do not turn Avast off. Exempt only these two binaries from HTTPS scanning:
  #   Avast → Settings → Protection → Core Shields → Web Shield → gear
  #   → Exceptions → add the files below. HTTPS scanning stays on for other apps.
  log "Avast HTTPS exception (required for walrus/sui, do not disable the shield)"
  printf '  %s\n' "${LOCAL_BIN}/walrus.exe" "${LOCAL_BIN}/sui.exe"
fi

log "T-INST"
fail=0
for cmd in forge cast sui walrus morse pnpm node jq; do
  if ! have "${cmd}"; then
    printf 'MISSING %s\n' "${cmd}" >&2
    fail=1
    continue
  fi
  printf '%s\n' "--- ${cmd} ---"
  "${cmd}" --version
done
printf '%s\n' "--- walrus info (testnet) ---"
walrus info
if [ "${fail}" -ne 0 ]; then
  die "T-INST failed."
fi
log "T-INST passed"
