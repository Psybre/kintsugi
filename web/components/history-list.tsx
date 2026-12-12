"use client";

import type { FragmentState } from "@kintsugi/shared";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { deployment } from "@/lib/deployment";
import { readLiveFragmentStates } from "@/lib/live-state";
import { manifest, usingMockManifest } from "@/lib/manifest-data";

const previewStates: FragmentState[] = manifest.fragments.map((fragment) => ({
  id: fragment.id,
  slug: fragment.slug,
  status: fragment.id === 3 || fragment.id === 5 ? "BROKEN" : fragment.id === 7 ? "RESTORED" : "ALIVE",
  mortal: fragment.mortal,
  originalBlobId: fragment.originalBlobId,
  endEpoch: fragment.endEpoch,
  aggregatorServes: fragment.id !== 3 && fragment.id !== 5,
  pool: fragment.id === 7 ? "3" : "0",
  patrons: fragment.id === 7 ? 2 : 0,
  restorations: fragment.id === 7 ? 1 : 0,
}));

export function HistoryList() {
  const [states, setStates] = useState(previewStates);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string>();
  const refresh = useCallback(async (force = false) => {
    if (usingMockManifest) return;
    setRefreshing(true);
    setError(undefined);
    try {
      setStates(await readLiveFragmentStates(manifest.fragments, {
        aggregatorUrl: process.env.NEXT_PUBLIC_WALRUS_AGGREGATOR ?? "https://aggregator.walrus-testnet.walrus.space",
        suiRpcUrl: process.env.NEXT_PUBLIC_SUI_RPC ?? "https://fullnode.testnet.sui.io:443",
        rescueAddress: deployment.rescue as `0x${string}`,
        force,
      }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "History could not be refreshed.");
    } finally {
      setRefreshing(false);
    }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  return (
    <div>
      <div className="mb-5 flex items-center justify-between gap-4 text-xs">
        <span className="text-parchment/40">{usingMockManifest ? "Preview timeline · live after seed" : "Timeline derived from public storage and Arc events"}</span>
        <button className="uppercase tracking-[0.16em] text-gold disabled:opacity-40" disabled={usingMockManifest || refreshing} onClick={() => void refresh(true)} type="button">
          {refreshing ? "Refreshing…" : "Refresh"}
        </button>
      </div>
      {error ? <p className="mb-4 border border-red-300/20 p-3 text-sm text-red-200">{error}</p> : null}
      <div className="space-y-3">
        {states.map((shard) => {
          const hasBroken = shard.status === "BROKEN" || shard.status === "RESTORED";
          return (
            <article className="lacquer-panel grid gap-5 rounded-sm p-6 md:grid-cols-[8rem_1fr_auto] md:items-center" key={shard.id}>
              <div>
                <p className="text-[0.62rem] uppercase tracking-[0.2em] text-gold/65">Piece</p>
                <h2 className="mt-1 font-serif text-3xl">Shard {String(shard.id).padStart(2, "0")}</h2>
              </div>
              <ol className="flex flex-wrap items-center gap-2 text-xs text-parchment/55">
                <li className="rounded-full border border-parchment/15 px-3 py-1.5">Seeded · rev 0</li>
                <li aria-hidden className="text-gold/35">→</li>
                <li className={`rounded-full border px-3 py-1.5 ${hasBroken ? "border-red-300/25 text-red-200" : "border-parchment/10 text-parchment/30"}`}>
                  {hasBroken ? (shard.mortal ? "Expired" : "Released") : `Alive until epoch ${shard.endEpoch ?? "—"}`}
                </li>
                {shard.status === "RESTORED" ? <><li aria-hidden className="text-gold/35">→</li><li className="rounded-full border border-gold/30 px-3 py-1.5 text-gold shadow-gold">Restored · {shard.restorations} cycle(s)</li></> : null}
              </ol>
              <div className="flex gap-4 text-[0.65rem] uppercase tracking-[0.16em]">
                <Link className="text-parchment/45 hover:text-gold" href={`/fragment/${shard.id}`}>Details</Link>
                {shard.status === "RESTORED" ? <Link className="text-gold" href={`/verify/${shard.id}`}>Verify seam</Link> : null}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
