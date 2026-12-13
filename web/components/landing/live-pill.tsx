"use client";

import type { FragmentState } from "@kintsugi/shared";
import { useEffect, useState } from "react";

import { readLiveFragmentStates } from "@/lib/live-state";
import { usingMockManifest } from "@/lib/manifest-data";

const LABEL: Record<FragmentState["status"], string> = {
  ALIVE: "alive on Walrus",
  BROKEN: "broken: waiting for a rescuer",
  RESTORED: "restored with a gold seam",
};

/** Live state of one shard, read in the browser from Walrus, Sui and Arc. */
export function LivePill({ id = 7 }: { id?: number }) {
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
    <span className="k-pill" data-status={status ?? (failed ? "unknown" : "loading")}>
      <span aria-hidden="true" className="k-pill-dot" />
      <span>
        Shard {String(id).padStart(2, "0")} ·{" "}
        {status ? LABEL[status] : failed ? "network state unavailable" : usingMockManifest ? "preview data" : "reading the chain…"}
      </span>
    </span>
  );
}
