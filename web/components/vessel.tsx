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
  published: boolean;
  status: FragmentStatus | "Checking" | "Unpublished";
  breakReason?: "EXPIRED" | "RELEASED";
  endEpoch?: number;
  pool: string;
  patrons: number;
  originalBlobId: string;
}

const manifestById = new Map(manifest.fragments.map((record) => [record.id, record]));

const baseFragments: FragmentView[] = (polygonData.fragments as unknown as FragmentPolygon[])
  .slice()
  .sort((a, b) => a.id - b.id)
  .map((fragment) => {
    const record = manifestById.get(fragment.id);
    if (!record) {
      return {
        ...fragment,
        published: false,
        status: "Unpublished",
        pool: "0.00",
        patrons: 0,
        originalBlobId: "",
      };
    }
    return {
      ...fragment,
      published: true,
      status: !usingMockManifest ? "Checking" : fragment.id === 7 ? "RESTORED" : "ALIVE",
      endEpoch: record.endEpoch,
      pool: usingMockManifest && fragment.id === 7 ? "3.00" : "0.00",
      patrons: usingMockManifest && fragment.id === 7 ? 2 : 0,
      originalBlobId: record.originalBlobId,
    };
  });

function points(polygon: [number, number][]): string {
  return polygon.map(([x, y]) => `${x},${y}`).join(" ");
}

const artworkFrame = `0 0 ${polygonData.canvas.width} ${polygonData.canvas.height}`;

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

  const stored = fragments.filter((fragment) => fragment.published).length;

  return (
    <section className="gallery-room" aria-labelledby="artwork-title">
      <ol className="gallery-premise">
        <li><span>01</span>A shard dies when its Walrus lease ends.</li>
        <li><span>02</span>Someone who kept the exact copy can bring it back.</li>
        <li><span>03</span>Arc pays in USDC only if those bytes match.</li>
      </ol>
      <figure className="gallery-object">
        <div className="gallery-stage">
          <svg
            aria-label="Kintsugi vessel. Shard 07 is stored. The other eleven pieces are drawn and not yet on Walrus."
            className="gallery-art"
            viewBox={artworkFrame}
          >
            <defs>
              <filter id="seam-grain">
                <feTurbulence type="fractalNoise" baseFrequency="0.28" numOctaves={2} seed={7} result="grain" />
                <feDisplacementMap in="SourceGraphic" in2="grain" scale={1.8} xChannelSelector="R" yChannelSelector="G" />
              </filter>
              {fragments.map((fragment) => (
                <clipPath id={`shard-clip-${fragment.id}`} key={fragment.id}>
                  <polygon points={points(fragment.polygon)} />
                </clipPath>
              ))}
            </defs>
            {fragments.map((fragment) => (
              <g
                aria-label={`Shard ${fragment.id}, ${(fragment.breakReason ?? fragment.status).toLowerCase()}`}
                className="gallery-piece"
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
                {fragment.published && fragment.status !== "BROKEN" ? (
                  <image
                    className="gallery-ceramic"
                    clipPath={`url(#shard-clip-${fragment.id})`}
                    height={fragment.bbox.h}
                    href={usingMockManifest
                      ? `/art/shards/${fragment.slug}.png`
                      : blobUrl(fragment.originalBlobId)}
                    id={`shard-art-${fragment.id}`}
                    preserveAspectRatio="none"
                    width={fragment.bbox.w}
                    x={fragment.bbox.x}
                    y={fragment.bbox.y}
                  />
                ) : (
                  <polygon className={fragment.published ? "gallery-void" : "gallery-absent"} points={points(fragment.polygon)} />
                )}
                <polygon
                  className="gallery-hit"
                  points={points(fragment.polygon)}
                />
                {fragment.status === "BROKEN" ? (
                  <path className="kintsugi-crack" d={crackPath(fragment)} />
                ) : null}
                {fragment.status === "RESTORED" ? (
                  <>
                    <mask id={`shard-surface-${fragment.id}`} style={{ maskType: "alpha" }}>
                      <use href={`#shard-art-${fragment.id}`} />
                    </mask>
                    <g aria-hidden="true" className="kintsugi-seam" mask={`url(#shard-surface-${fragment.id})`}>
                      <polygon className="seam-shadow" points={points(fragment.polygon)} strokeWidth={seamWidth(fragment.pool) + 1.5} />
                      <g filter="url(#seam-grain)">
                        <polygon className="seam-metal" points={points(fragment.polygon)} strokeWidth={seamWidth(fragment.pool)} />
                        <polygon className="seam-edge" points={points(fragment.polygon)} strokeWidth={seamWidth(fragment.pool) * 0.45} />
                      </g>
                      <polygon className="seam-glint" pathLength={100} points={points(fragment.polygon)} strokeWidth={seamWidth(fragment.pool) * 0.55} />
                    </g>
                  </>
                ) : null}
              </g>
            ))}
          </svg>
          {hovered ? (
            <div className="gallery-note">
              <span className="text-gold">Shard {String(hovered.id).padStart(2, "0")}</span>
              <span className="mx-2 text-parchment/25">·</span>
              <span className="text-parchment/65">{hovered.published ? (hovered.breakReason ?? (hovered.endEpoch === undefined ? hovered.status : `ends at epoch ${hovered.endEpoch}`)) : "Not stored on Walrus"}</span>
            </div>
          ) : null}
        </div>
        <figcaption className="gallery-caption">
          <p className="room-label">Kintsugi #1</p>
          <h1 id="artwork-title">Walrus forgets.<br />People remember.</h1>
        </figcaption>
      </figure>

      <aside className="gallery-record" aria-label="Shard details">
        {manifest.network === "mainnet" ? (
          <p className="gallery-provenance">
            Shard {String(fragments.find((fragment) => fragment.published)?.id ?? 7).padStart(2, "0")} is on Walrus mainnet. The other {12 - stored} are drawn here and were not stored. Rewards are on Arc testnet.
          </p>
        ) : null}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-serif text-3xl text-parchment">Shard {String(selected.id).padStart(2, "0")}</h2>
          </div>
          <span className="room-label" data-restored={selected.status === "RESTORED"}>
            {selected.published ? (selected.status === "BROKEN" ? selected.breakReason : selected.status) : "Not stored"}
          </span>
        </div>
        {selected.published ? (
          <dl className="mt-3 divide-y divide-parchment/10 text-sm">
            <div className="flex justify-between py-4"><dt className="text-parchment/45">Death epoch</dt><dd>{selected.endEpoch ?? "—"}</dd></div>
            <div className="flex justify-between py-4"><dt className="text-parchment/45">Rescue pool</dt><dd>{selected.pool} USDC</dd></div>
            <div className="flex justify-between py-4"><dt className="text-parchment/45">Patrons</dt><dd>{selected.patrons}</dd></div>
          </dl>
        ) : (
          <p className="gallery-provenance">This piece is part of the drawing. It has not been uploaded to Walrus.</p>
        )}
        <button className="gallery-refresh" disabled={refreshing || usingMockManifest} onClick={() => void loadLiveState(true)} type="button">
          {usingMockManifest ? "Preview data" : refreshing ? "Refreshing…" : "Refresh network state"}
        </button>
        {selected.published ? (
          <Link
            className="room-link"
            href={`/fragment/${selected.id}`}
          >
            Open shard
          </Link>
        ) : null}
        {selected.published && selected.status === "RESTORED" ? (
          <button
            className="room-link room-link-gold"
            onClick={() => setVerificationOpen(true)}
            type="button"
          >
            Verify gold seam
          </button>
        ) : null}
      </aside>
      {verificationOpen ? (
        <div aria-label="Gold seam verification" aria-modal="true" className="seam-overlay" role="dialog">
          <div className="seam-dossier">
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
