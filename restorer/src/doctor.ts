// Pre-flight check for demo day: `pnpm --filter restorer doctor`.
// Read-only: sends no transactions, stores nothing. Prints names and public addresses only, never secrets.
import "./env";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { formatUnits, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { kintsugiRescueAbi, USDC_DECIMALS, type Fragment } from "@kintsugi/shared";
import { loadManifest, repoRoot } from "@kintsugi/shared/node";
import { publicClient } from "./arc";
import * as walrus from "./walrus";
import * as morse from "./morse";
import { parseJsonOutput, run } from "./exec";
import { arcNetwork, morseEnv, morseGlobalArgs, storageNetwork, walrusGlobalArgs } from "./net";

type Row = { ok: boolean | "warn"; name: string; detail?: string };
const rows: Row[] = [];
const add = (ok: Row["ok"], name: string, detail?: string) => rows.push({ ok, name, detail });
const attempt = async (name: string, f: () => Promise<string | void>) => {
  try {
    add(true, name, (await f()) ?? undefined);
  } catch (e: any) {
    add(false, name, String(e?.message ?? e).split("\n")[0]!.slice(0, 160));
  }
};

const net = storageNetwork();

async function main() {
  add(true, "networks", `storage (Walrus/Morse/Sui) ${net} · arc ${arcNetwork()}`);
  // 1. Environment (names only)
  for (const k of ["VERIFIER_PRIVATE_KEY", "RESCUE_CONTRACT_ADDRESS", "MORSE_PRIVATE_KEY"]) add(!!process.env[k], `env ${k}`, process.env[k] ? "set" : "missing");
  const tok = process.env.DEMO_ADMIN_TOKEN ?? "";
  add(tok.length >= 16 ? true : "warn", "env DEMO_ADMIN_TOKEN", tok.length >= 16 ? "set" : "missing or < 16 chars: /break is disabled");

  // 2. Binaries
  await attempt("walrus binary", async () => walrus.walrusVersion());
  await attempt("morse binary", async () => morse.morseVersion());

  // 3. Walrus network state
  await attempt("walrus epoch", async () => {
    const out = await run("walrus", process.env.WALRUS_BIN ?? "walrus", [...walrusGlobalArgs(), "info", "--json"]);
    const epoch = await walrus.currentEpoch();
    if (out.includes("Epoch change is currently in progress")) throw new Error(`epoch ${epoch}: epoch change in progress, stores will fail`);
    return `epoch ${epoch}, stores should work`;
  });

  // 4. Morse active publication (restorer calls `entry get` without -P/-C)
  await attempt("morse active publication", async () => {
    const raw: any = parseJsonOutput(
      "morse",
      await run("morse", process.env.MORSE_BIN ?? "morse", [...morseGlobalArgs(), "status"], {
        env: morseEnv(),
        extendEnv: false,
        timeoutMs: 30_000,
      }),
    );
    const pub = raw?.publication ?? raw?.activePublication;
    const col = raw?.collection ?? raw?.activeCollection;
    if (raw?.network && raw.network !== net) throw new Error(`morse resolved network ${raw.network}, expected ${net}`);
    if (!pub) throw new Error("no active publication: run `morse use <publication> shards` after the seed");
    return `publication ${typeof pub === "object" ? JSON.stringify(pub).slice(0, 60) : pub}, collection ${col ?? "none"}`;
  });

  // 5. Arc contract and verifier
  const rescue = process.env.RESCUE_CONTRACT_ADDRESS as Hex | undefined;
  const pc = publicClient();
  if (rescue && process.env.VERIFIER_PRIVATE_KEY) {
    await attempt("contract verifier == VERIFIER key", async () => {
      const me = privateKeyToAccount(process.env.VERIFIER_PRIVATE_KEY as Hex).address;
      const onChain = (await pc.readContract({ address: rescue, abi: kintsugiRescueAbi, functionName: "verifier" })) as Hex;
      if (onChain.toLowerCase() !== me.toLowerCase()) throw new Error(`contract verifier ${onChain} != key ${me}`);
      return me;
    });
    await attempt("verifier gas balance", async () => {
      const me = privateKeyToAccount(process.env.VERIFIER_PRIVATE_KEY as Hex).address;
      const bal = await pc.getBalance({ address: me });
      const usdc = Number(formatUnits(bal, 18));
      if (usdc < 0.05) throw new Error(`${usdc.toFixed(4)} USDC: too low for release gas`);
      return `${usdc.toFixed(3)} USDC`;
    });
  }

  // 6. Manifest, registration and expected blob ids (after the seed)
  let fragments: Fragment[] = [];
  try {
    fragments = loadManifest(net).fragments;
    add(true, "manifest", `${fragments.length} fragments in config/fragments.${net}.json`);
  } catch {
    add("warn", "manifest", `config/fragments.${net}.json missing: seed not done yet`);
  }
  const expectedPath = resolve(repoRoot(), `config/fragments.expected.${net}.json`);
  if (fragments.length && existsSync(expectedPath)) {
    const { readFileSync } = await import("node:fs");
    const exp = JSON.parse(readFileSync(expectedPath, "utf8")) as { fragments: { id: number; expectedBlobId: string }[] };
    const bad = fragments.filter((f) => {
      const e = exp.fragments.find((x) => x.id === f.id);
      return e && e.expectedBlobId !== f.originalBlobId;
    });
    add(bad.length === 0, "seeded blob ids == precomputed", bad.length ? `mismatch: ${bad.map((f) => f.slug).join(", ")}` : "all match");
  }
  if (fragments.length && rescue) {
    const regs = await Promise.all(
      fragments.map((f) =>
        pc
          .readContract({ address: rescue, abi: kintsugiRescueAbi, functionName: "originalBlobId", args: [BigInt(f.id)] })
          .then((v) => ({ f, ok: (v as string).toLowerCase() === f.originalBlobIdHex.toLowerCase(), zero: /^0x0+$/.test(v as string) }))
          .catch(() => ({ f, ok: false, zero: true })),
      ),
    );
    const missing = regs.filter((r) => r.zero).map((r) => r.f.id);
    const wrong = regs.filter((r) => !r.ok && !r.zero).map((r) => r.f.id);
    add(missing.length === 0 && wrong.length === 0, "fragments registered on Arc",
      wrong.length ? `WRONG blob id for ${wrong.join(",")}: redeploy` : missing.length ? `not registered: ${missing.join(",")}` : `${regs.length}/${regs.length}`);
    const pools = await Promise.all(
      fragments.map((f) => pc.readContract({ address: rescue, abi: kintsugiRescueAbi, functionName: "pool", args: [BigInt(f.id)] }).catch(() => 0n)),
    );
    const funded = fragments.flatMap((f, i) => ((pools[i] as bigint) > 0n ? [`#${f.id} ${formatUnits(pools[i] as bigint, USDC_DECIMALS)}`] : []));
    add(true, "funded pools", funded.length ? funded.join(" ") : "none");
  }

  // 7. Aggregator for each shard (after the seed)
  if (fragments.length) {
    const served = await Promise.all(fragments.map((f) => walrus.headAggregator(f.originalBlobId).catch(() => false)));
    const down = fragments.filter((_, i) => !served[i]).map((f) => f.slug);
    add(down.length === 0 ? true : "warn", "aggregator serves shards", down.length ? `not served (BROKEN): ${down.join(", ")}` : `all ${fragments.length}`);
  }

  for (const r of rows) console.log(`${r.ok === true ? "✅" : r.ok === "warn" ? "⚠️ " : "❌"} ${r.name}${r.detail ? ` — ${r.detail}` : ""}`);
  process.exit(rows.some((r) => r.ok === false) ? 1 : 0);
}

main().catch((e) => {
  console.error(e?.message ?? e);
  process.exit(1);
});
