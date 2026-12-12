"use client";

import { formatUsdc, type FragmentState, type FragmentStatus } from "@kintsugi/shared";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { SeamVerification } from "@/components/seam-verification";
import { readLiveFragmentStates } from "@/lib/live-state";
import { blobUrl, manifest, usingMockManifest } from "@/lib/manifest-data";
import polygonData from "@/public/art/polygons.json";

interface FragmentPolygon {
  id: number;
  slug: string;
  polygon: [number, number][];
  bbox: { x: number; y: number; w: number; h: number };
}

interface FragmentView extends FragmentPolygon {
  status: FragmentStatus | "Checking";
  breakReason?: "EXPIRED" | "RELEASED";
  endEpoch?: number;
  pool: string;
  patrons: number;
  originalBlobId: string;
}

const baseFragments = manifest.fragments.flatMap((record): FragmentView[] => {
  const fragment = (polygonData.fragments as unknown as FragmentPolygon[]).find(({ id }) => id === record.id);
  if (!fragment) return [];
  return [{
  ...fragment,
  status: !usingMockManifest ? "Checking" : fragment.id === 3 || fragment.id === 5 ? "BROKEN" : fragment.id === 7 ? "RESTORED" : "ALIVE",
  breakReason: usingMockManifest && fragment.id === 3 ? "EXPIRED" : usingMockManifest && fragment.id === 5 ? "RELEASED" : undefined,
  endEpoch: record.endEpoch,
  pool: usingMockManifest && fragment.id === 7 ? "3.00" : "0.00",
  patrons: usingMockManifest && fragment.id === 7 ? 2 : 0,
  originalBlobId: record.originalBlobId,
  }];
});

function points(polygon: [number, number][]): string {
  return polygon.map(([x, y]) => `${x},${y}`).join(" ");
}

function seamWidth(pool: string): number {
  return 3 + Math.log2(Number(pool) + 1) * 4;
}

function crackPath(fragment: FragmentPolygon): string {
  const center = fragment.polygon.reduce<[number, number]>(
    ([x, y], point) => [x + point[0] / fragment.polygon.length, y + point[1] / fragment.polygon.length],
    [0, 0],
  );
  const top = [...fragment.polygon].sort((a, b) => a[1] - b[1])[0] ?? center;
  const bottom = [...fragment.polygon].sort((a, b) => b[1] - a[1])[0] ?? center;
  const bias = fragment.id % 2 === 0 ? 1 : -1;
  return `M ${top[0]} ${top[1]} L ${center[0] + 18 * bias} ${center[1] - 28} L ${center[0] - 13 * bias} ${center[1] + 22} L ${bottom[0]} ${bottom[1]}`;
}

export function Vessel() {
  const [selectedId, setSelectedId] = useState(7);
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [verificationOpen, setVerificationOpen] = useState(false);
  const [liveStates, setLiveStates] = useState<FragmentState[]>();
  const [refreshing, setRefreshing] = useState(false);
  const loadLiveState = useCallback(async (force = false) => {
    if (usingMockManifest) return;
    setRefreshing(true);
    try {
      setLiveStates(await readLiveFragmentStates(force));
    } finally {
      setRefreshing(false);
    }
  }, []);
  useEffect(() => { void loadLiveState(); }, [loadLiveState]);
  const fragments = useMemo(() => baseFragments.map((fragment) => {
    const live = liveStates?.find(({ id }) => id === fragment.id);
    if (!live) return fragment;
    return {
      ...fragment,
      status: live.status,
      breakReason: live.status === "BROKEN" ? (live.mortal ? "EXPIRED" : "RELEASED") : undefined,
      endEpoch: live.endEpoch ?? fragment.endEpoch,
      pool: formatUsdc(BigInt(live.pool)),
      patrons: live.patrons,
    } satisfies FragmentView;
  }), [liveStates]);
  const selected = useMemo(() => fragments.find(({ id }) => id === selectedId) ?? fragments[0]!, [fragments, selectedId]);
  const hovered = hoveredId ? fragments.find(({ id }) => id === hoveredId) : undefined;

  if (!selected) return <p>No artwork fragments are available.</p>;

  return (
    <section className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="lacquer-panel relative aspect-square overflow-hidden rounded-sm">
        <svg
          aria-label={`Kintsugi vessel showing ${fragments.length} interactive shards`}
          className="h-full w-full"
          role="img"
          viewBox={`0 0 ${polygonData.canvas.width} ${polygonData.canvas.height}`}
        >
          <defs>
            {fragments.map((fragment) => (
              <clipPath id={`shard-clip-${fragment.id}`} key={fragment.id}>
                <polygon points={points(fragment.polygon)} />
              </clipPath>
            ))}
          </defs>
          {fragments.map((fragment) => (
            <g
              aria-label={`Shard ${fragment.id}, ${(fragment.breakReason ?? fragment.status).toLowerCase()}`}
              className="group cursor-pointer focus:outline-none"
              key={fragment.id}
              onBlur={() => setHoveredId(null)}
              onClick={() => {
                setSelectedId(fragment.id);
                if (fragment.status === "RESTORED") setVerificationOpen(true);
              }}
              onFocus={() => setHoveredId(fragment.id)}
              onMouseEnter={() => setHoveredId(fragment.id)}
              onMouseLeave={() => setHoveredId(null)}
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  setSelectedId(fragment.id);
                  if (fragment.status === "RESTORED") setVerificationOpen(true);
                }
              }}
            >
              {fragment.status !== "BROKEN" ? (
                <image
                  clipPath={`url(#shard-clip-${fragment.id})`}
                  height={fragment.bbox.h}
                  href={usingMockManifest
                    ? `/art/shards/${fragment.slug}.png`
                    : blobUrl(fragment.originalBlobId)}
                  preserveAspectRatio="none"
                  width={fragment.bbox.w}
                  x={fragment.bbox.x}
                  y={fragment.bbox.y}
                />
              ) : (
                <polygon className="fill-black/90 stroke-red-950/80 stroke-[5]" points={points(fragment.polygon)} />
              )}
              <polygon
                className={`fill-transparent transition duration-300 group-hover:fill-gold/5 ${
                  fragment.status === "RESTORED"
                    ? "kintsugi-seam stroke-gold"
                    : selectedId === fragment.id
                      ? "stroke-gold/55 stroke-[5]"
                      : "stroke-transparent stroke-[5] group-hover:stroke-gold/70"
                }`}
                points={points(fragment.polygon)}
                style={fragment.status === "RESTORED" ? { strokeWidth: seamWidth(fragment.pool) } : undefined}
              />
              {fragment.status === "BROKEN" ? (
                <path className="kintsugi-crack fill-none stroke-parchment/50 stroke-[4]" d={crackPath(fragment)} />
              ) : null}
              {fragment.status === "RESTORED" ? (
                <text
                  className="pointer-events-none fill-gold text-[20px] font-medium tracking-wide"
                  textAnchor="middle"
                  x={fragment.bbox.x + fragment.bbox.w / 2}
                  y={fragment.bbox.y + fragment.bbox.h / 2}
                >
                  {usingMockManifest ? `0xabc…123 · ${fragment.pool} USDC · ${fragment.patrons} patrons` : "Verify gold seam"}
                </text>
              ) : null}
            </g>
          ))}
        </svg>
        {hovered ? (
          <div className="pointer-events-none absolute left-5 top-5 border border-gold/25 bg-lacquer/90 px-4 py-3 text-xs shadow-gold backdrop-blur">
            <span className="text-gold">Shard {String(hovered.id).padStart(2, "0")}</span>
            <span className="mx-2 text-parchment/25">·</span>
            <span className="text-parchment/65">{hovered.breakReason ?? (hovered.endEpoch === undefined ? hovered.status : `ends at epoch ${hovered.endEpoch}`)}</span>
          </div>
        ) : null}
        <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-4 border border-parchment/10 bg-lacquer/85 px-4 py-2 text-[0.62rem] uppercase tracking-[0.16em] text-parchment/60 backdrop-blur">
          <span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-emerald-300/70" /> Alive</span>
          <span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-black ring-1 ring-parchment/35" /> Expired / Released</span>
          <span className="flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-gold shadow-gold" /> Restored</span>
        </div>
      </div>

      <aside className="lacquer-panel rounded-sm p-7 lg:sticky lg:top-6">
        {manifest.network === "mainnet" ? (
          <p className="mb-4 text-xs text-parchment/55">
            Live demo · {fragments.length} of 12 shards on Walrus mainnet · Rewards on Arc testnet
          </p>
        ) : null}
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[0.65rem] uppercase tracking-[0.24em] text-gold/75">Selected piece</p>
            <h2 className="mt-2 font-serif text-4xl text-parchment">Shard {String(selected.id).padStart(2, "0")}</h2>
          </div>
          <span className={`rounded-full border px-3 py-1 text-[0.65rem] tracking-widest ${
            selected.status === "RESTORED"
              ? "border-gold/30 bg-gold/5 text-gold"
              : selected.status === "BROKEN"
                ? "border-red-300/20 bg-red-300/5 text-red-200"
                : "border-emerald-300/20 bg-emerald-300/5 text-emerald-200"
          }`}>
            {selected.status === "BROKEN" ? selected.breakReason : selected.status}
          </span>
        </div>
        <dl className="mt-8 divide-y divide-parchment/10 text-sm">
          <div className="flex justify-between py-4"><dt className="text-parchment/45">Death epoch</dt><dd>{selected.endEpoch ?? "—"}</dd></div>
          <div className="flex justify-between py-4"><dt className="text-parchment/45">Rescue pool</dt><dd>{selected.pool} USDC</dd></div>
          <div className="flex justify-between py-4"><dt className="text-parchment/45">Patrons</dt><dd>{selected.patrons}</dd></div>
        </dl>
        <button className="mb-4 text-[0.65rem] uppercase tracking-[0.16em] text-parchment/40 hover:text-gold disabled:opacity-40" disabled={refreshing || usingMockManifest} onClick={() => void loadLiveState(true)} type="button">
          {usingMockManifest ? "Preview data" : refreshing ? "Refreshing…" : "Refresh network state"}
        </button>
        <Link
          className="mt-7 flex w-full items-center justify-center border border-gold/40 px-4 py-3 text-xs uppercase tracking-[0.22em] text-gold transition hover:bg-gold hover:text-lacquer"
          href={`/fragment/${selected.id}`}
        >
          Open shard
        </Link>
        {selected.status === "RESTORED" ? (
          <button
            className="mt-3 flex w-full items-center justify-center bg-gold px-4 py-3 text-xs font-semibold uppercase tracking-[0.22em] text-lacquer transition hover:bg-[#e3c75f]"
            onClick={() => setVerificationOpen(true)}
            type="button"
          >
            Verify gold seam
          </button>
        ) : null}
      </aside>
      {verificationOpen ? (
        <div aria-modal="true" className="fixed inset-0 z-50 overflow-y-auto bg-black/80 p-4 backdrop-blur-sm md:p-10" role="dialog">
          <div className="mx-auto max-w-6xl border border-gold/20 bg-lacquer p-5 shadow-2xl md:p-8">
            <div className="mb-5 flex justify-end">
              <button className="text-xs uppercase tracking-[0.18em] text-parchment/55 hover:text-gold" onClick={() => setVerificationOpen(false)} type="button">
                Close ×
              </button>
            </div>
            <SeamVerification fragmentId={selected.id} />
          </div>
        </div>
      ) : null}
    </section>
  );
}
