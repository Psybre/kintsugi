"use client";

import type { FragmentState } from "@kintsugi/shared";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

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
  const [states, setStates] = useState(usingMockManifest ? previewStates : []);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string>();
  const refresh = useCallback(async (force = false) => {
    if (usingMockManifest) return;
    setRefreshing(true);
    setError(undefined);
    try {
      setStates(await readLiveFragmentStates(force));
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
        <button className="k-mini disabled:opacity-40" disabled={usingMockManifest || refreshing} onClick={() => void refresh(true)} type="button">
          {refreshing ? "Refreshing…" : "Refresh"}
        </button>
      </div>
      {error ? <p className="mb-4 text-sm text-parchment/75">{error}</p> : null}
      <div className="space-y-3">
        {states.map((shard) => {
          const hasBroken = shard.status === "BROKEN" || shard.status === "RESTORED";
          return (
            <article className="history-piece" key={shard.id}>
              <h2 className="font-serif text-3xl">Shard {String(shard.id).padStart(2, "0")}</h2>
              <ol className="history-scar">
                <li>Seeded <span className="mt-1 block text-xs text-parchment/60">rev 0</span></li>
                <li>
                  {hasBroken ? (shard.mortal ? "Expired" : "Released") : `Alive until epoch ${shard.endEpoch ?? "—"}`}
                </li>
                {shard.status === "RESTORED" ? (
                  <li className="history-mend">Restored <span className="mt-1 block text-xs text-parchment/60">{shard.restorations} {shard.restorations === 1 ? "cycle" : "cycles"}</span></li>
                ) : null}
              </ol>
              <div className="flex flex-wrap gap-2">
                <Link className="room-link" href={`/fragment/${shard.id}`}>Details</Link>
                {shard.status === "RESTORED" ? <Link className="room-link room-link-gold" href={`/verify/${shard.id}`}>Verify seam</Link> : null}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
