"use client";

import { formatUsdc, type FragmentState } from "@kintsugi/shared";
import { useCallback, useEffect, useState } from "react";

import { ReturnShard } from "@/components/return-shard";
import { SponsorForm } from "@/components/sponsor-form";
import { readLiveFragmentStates } from "@/lib/live-state";
import { blobUrl, manifest, usingMockManifest } from "@/lib/manifest-data";

function mockState(fragmentId: number): FragmentState {
  const fragment = manifest.fragments.find(({ id }) => id === fragmentId);
  return {
    id: fragmentId,
    slug: fragment?.slug ?? `shard-${String(fragmentId).padStart(2, "0")}`,
    status: fragmentId === 3 || fragmentId === 5 ? "BROKEN" : fragmentId === 7 ? "RESTORED" : "ALIVE",
    mortal: fragment?.mortal ?? fragmentId <= 6,
    originalBlobId: fragment?.originalBlobId ?? "",
    endEpoch: fragment?.endEpoch ?? (fragmentId <= 6 ? 212 : 216),
    aggregatorServes: fragmentId !== 3 && fragmentId !== 5,
    pool: fragmentId === 7 ? "3000000" : "0",
    patrons: fragmentId === 7 ? 2 : 0,
    restorations: fragmentId === 7 ? 1 : 0,
  };
}

export function FragmentDetail({ fragmentId }: { fragmentId: number }) {
  const fragment = manifest.fragments.find(({ id }) => id === fragmentId);
  const [state, setState] = useState<FragmentState | undefined>(() => usingMockManifest ? mockState(fragmentId) : undefined);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string>();

  const refresh = useCallback(async (force = false) => {
    if (usingMockManifest || !fragment) return;
    setRefreshing(true);
    setError(undefined);
    try {
      const next = (await readLiveFragmentStates(force)).find(({ id }) => id === fragmentId);
      if (next) setState(next);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Network state could not be loaded.");
    } finally {
      setRefreshing(false);
    }
  }, [fragment, fragmentId]);

  useEffect(() => { void refresh(); }, [refresh]);

  if (!fragment) {
    return <section className="text-parchment/70">Unknown shard.</section>;
  }

  const brokenLabel = state?.status === "BROKEN" ? (state.mortal ? "Expired" : "Released") : state?.status === "RESTORED" ? "Restored in gold" : state?.status === "ALIVE" ? "Alive on Walrus" : "Reading the chain…";
  const downloadUrl = usingMockManifest ? `/art/shards/${fragment.slug}.png` : blobUrl(fragment.originalBlobId);

  return (
    <section className="fragment-record">
      <div>
        <div className="flex items-center justify-between gap-4">
          <p className="room-label" data-restored={state?.status === "RESTORED"}>{brokenLabel}</p>
          <button className="k-mini disabled:opacity-40" disabled={refreshing || usingMockManifest} onClick={() => void refresh(true)} type="button">
            {usingMockManifest ? "Preview data" : refreshing ? "Refreshing…" : "Refresh"}
          </button>
        </div>
        <dl className="mt-6 divide-y divide-parchment/10 text-sm">
          <div className="flex justify-between py-3"><dt className="text-parchment/40">End epoch</dt><dd>{state?.endEpoch ?? "—"}</dd></div>
          <div className="flex justify-between py-3"><dt className="text-parchment/40">Rescue pool</dt><dd>{state ? `${formatUsdc(BigInt(state.pool))} USDC` : "—"}</dd></div>
          <div className="flex justify-between py-3"><dt className="text-parchment/40">Patrons</dt><dd>{state?.patrons ?? "—"}</dd></div>
          <div className="flex justify-between py-3"><dt className="text-parchment/40">Restorations</dt><dd>{state?.restorations ?? "—"}</dd></div>
        </dl>
        {state && state.status !== "BROKEN" ? (
          <a className="room-link mt-6" download={`${fragment.slug}.png`} href={downloadUrl}>
            Download a copy ↓
          </a>
        ) : null}
        {error ? <p className="mt-4 text-xs text-parchment/70">{error}</p> : null}
      </div>
      <div>
        <SponsorForm fragmentId={fragmentId} onFunded={() => void refresh(true)} />
        <ReturnShard broken={state?.status === "BROKEN"} fragmentId={fragmentId} />
      </div>
    </section>
  );
}
