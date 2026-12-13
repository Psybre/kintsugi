"use client";

import type { FragmentState } from "@kintsugi/shared";
import { useEffect, useState } from "react";

import { readLiveFragmentStates } from "@/lib/live-state";
import { usingMockManifest } from "@/lib/manifest-data";

const LABEL: Record<FragmentState["status"], string> = {
  ALIVE: "Alive on Walrus",
  BROKEN: "Broken, awaiting a rescuer",
  RESTORED: "Restored in gold",
};

/** Live state of one shard, read in the browser from Walrus, Sui and Arc. */
export function LiveStatus({ id = 7 }: { id?: number }) {
  const [state, setState] = useState<FragmentState>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (usingMockManifest) return;
    let cancelled = false;
    readLiveFragmentStates()
      .then((all) => !cancelled && setState(all.find((s) => s.id === id)))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [id]);
  const status = state?.status;
  return (
    <span className="k-status" data-status={status ?? (failed ? "unknown" : "loading")} title="Read live from Walrus, Sui and Arc">
      <span aria-hidden="true" className="k-status-mark" />
      {status ? LABEL[status] : failed ? "Network state unavailable" : usingMockManifest ? "Preview data" : "Reading the chain…"}
    </span>
  );
}
