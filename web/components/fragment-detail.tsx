"use client";

import type { FragmentState } from "@kintsugi/shared";
import { useCallback, useEffect, useState } from "react";

import { ReturnShard } from "@/components/return-shard";
import { SponsorForm } from "@/components/sponsor-form";
import { deployment } from "@/lib/deployment";
import { readLiveFragmentStates } from "@/lib/live-state";
import { manifest, usingMockManifest } from "@/lib/manifest-data";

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
    pool: fragmentId === 7 ? "3" : "0",
    patrons: fragmentId === 7 ? 2 : 0,
    restorations: fragmentId === 7 ? 1 : 0,
  };
}

export function FragmentDetail({ fragmentId }: { fragmentId: number }) {
  const fragment = manifest.fragments.find(({ id }) => id === fragmentId);
  const [state, setState] = useState<FragmentState>(() => mockState(fragmentId));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string>();

  const refresh = useCallback(async (force = false) => {
    if (usingMockManifest || !fragment) return;
    setRefreshing(true);
    setError(undefined);
    try {
      const [next] = await readLiveFragmentStates([fragment], {
        aggregatorUrl: process.env.NEXT_PUBLIC_WALRUS_AGGREGATOR ?? "https://aggregator.walrus-testnet.walrus.space",
        suiRpcUrl: process.env.NEXT_PUBLIC_SUI_RPC ?? "https://fullnode.testnet.sui.io:443",
        rescueAddress: deployment.rescue as `0x${string}`,
        force,
      });
      if (next) setState(next);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Network state could not be loaded.");
    } finally {
      setRefreshing(false);
    }
  }, [fragment]);

  useEffect(() => { void refresh(); }, [refresh]);

  if (!fragment) {
    return <section className="lacquer-panel max-w-xl rounded-sm p-8 text-red-200">Unknown shard.</section>;
  }

  const brokenLabel = state.status === "BROKEN" ? (state.mortal ? "Expired" : "Released") : state.status;
  const aggregator = (process.env.NEXT_PUBLIC_WALRUS_AGGREGATOR ?? "https://aggregator.walrus-testnet.walrus.space").replace(/\/$/, "");
  const downloadUrl = usingMockManifest ? `/art/shards/${fragment.slug}.png` : `${aggregator}/v1/blobs/${fragment.originalBlobId}`;

  return (
    <section className="lacquer-panel max-w-xl rounded-sm p-8">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm uppercase tracking-[0.2em] text-gold">State · {brokenLabel}</p>
        <button className="text-[0.65rem] uppercase tracking-[0.16em] text-parchment/40 hover:text-gold disabled:opacity-40" disabled={refreshing || usingMockManifest} onClick={() => void refresh(true)} type="button">
          {usingMockManifest ? "Preview data" : refreshing ? "Refreshing…" : "Refresh"}
        </button>
      </div>
      <dl className="mt-6 divide-y divide-parchment/10 text-sm">
        <div className="flex justify-between py-3"><dt className="text-parchment/40">End epoch</dt><dd>{state.endEpoch ?? "—"}</dd></div>
        <div className="flex justify-between py-3"><dt className="text-parchment/40">Rescue pool</dt><dd>{state.pool} USDC</dd></div>
        <div className="flex justify-between py-3"><dt className="text-parchment/40">Patrons</dt><dd>{state.patrons}</dd></div>
        <div className="flex justify-between py-3"><dt className="text-parchment/40">Restorations</dt><dd>{state.restorations}</dd></div>
      </dl>
      {state.status !== "BROKEN" ? (
        <a className="mt-6 flex w-full items-center justify-center border border-parchment/15 px-4 py-3 text-xs uppercase tracking-[0.18em] text-parchment/60 transition hover:border-gold hover:text-gold" download={`${fragment.slug}.png`} href={downloadUrl}>
          Take a piece home
        </a>
      ) : null}
      <div className="mt-8"><SponsorForm fragmentId={fragmentId} onFunded={() => void refresh(true)} /></div>
      <ReturnShard broken={state.status === "BROKEN"} fragmentId={fragmentId} />
      {error ? <p className="mt-4 text-xs text-red-200">{error}</p> : null}
    </section>
  );
}
