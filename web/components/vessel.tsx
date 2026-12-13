"use client";

import { formatUsdc, type FragmentState, type FragmentStatus } from "@kintsugi/shared";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { SeamVerification } from "@/components/seam-verification";
import { readLiveFragmentStates } from "@/lib/live-state";
import { blobUrl, manifest, usingMockManifest } from "@/lib/manifest-data";
import { story } from "@/lib/story-facts";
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

const artworkFrame = "150 250 910 810";

// Seam weight comes from the reward that was paid. The pool resets to 0 after a release, so the
// known payout of the documented rescue is used for that shard.
function seamWidth(pool: string): number {
  return 5 + Math.log2(Number(pool) + 1) * 5;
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
  const label = (f: FragmentView) =>
    !f.published ? "Drawn, not stored" : f.status === "BROKEN" ? (f.breakReason === "EXPIRED" ? "Expired" : "Broken") : f.status === "Checking" ? "Reading chain…" : f.status === "RESTORED" ? "Restored" : "Alive";
  const tone = (f: FragmentView) => (!f.published ? "drawn" : f.status === "RESTORED" ? "gold" : f.status === "BROKEN" ? "red" : f.status === "ALIVE" ? "green" : "quiet");
  const pad = (id: number) => String(id).padStart(2, "0");

  return (
    <section className="g-room" aria-labelledby="artwork-title">
      <header className="g-head">
        <div>
          <p className="k-kicker">The gallery</p>
          <h1 className="g-title" id="artwork-title">The vessel</h1>
          <p className="g-sub">
            Twelve shards, one artwork. {stored === 1 ? "One shard is" : `${stored} shards are`} stored on Walrus {manifest.network} and can really die.
            Hover a piece to read it; select the live one to inspect its seam.
          </p>
        </div>
        <ul className="g-legend" aria-label="Legend">
          <li data-tone="green">Alive on Walrus</li>
          <li data-tone="red">Broken, awaiting a rescuer</li>
          <li data-tone="gold">Restored in gold</li>
          <li data-tone="drawn">Drawn, not stored</li>
        </ul>
      </header>

      <div className="g-grid">
        <figure className="g-stage">
          <div aria-hidden="true" className="g-stage-glow" />
          <svg
            aria-label={`Kintsugi vessel. ${stored} of 12 shards stored on Walrus.`}
            className="g-art"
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
                aria-label={`Shard ${fragment.id}, ${label(fragment).toLowerCase()}`}
                className="g-piece"
                data-published={fragment.published}
                data-selected={fragment.id === selected.id}
                data-tone={tone(fragment)}
                key={fragment.id}
                onBlur={() => setHoveredId(null)}
                onClick={() => setSelectedId(fragment.id)}
                onFocus={() => setHoveredId(fragment.id)}
                onMouseEnter={() => setHoveredId(fragment.id)}
                onMouseLeave={() => setHoveredId(null)}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") setSelectedId(fragment.id);
                }}
              >
                {fragment.published && fragment.status === "BROKEN" ? (
                  <polygon className="gallery-void" points={points(fragment.polygon)} />
                ) : (
                  <image
                    className="g-ceramic"
                    clipPath={`url(#shard-clip-${fragment.id})`}
                    height={fragment.bbox.h}
                    href={`/art/shards/${fragment.slug}.png`}
                    id={`shard-art-${fragment.id}`}
                    preserveAspectRatio="none"
                    width={fragment.bbox.w}
                    x={fragment.bbox.x}
                    y={fragment.bbox.y}
                  />
                )}
                <polygon className="g-hit" points={points(fragment.polygon)} />
                {fragment.status === "BROKEN" ? <path className="kintsugi-crack" d={crackPath(fragment)} /> : null}
                {fragment.status === "RESTORED" ? (() => { const w = seamWidth(fragment.id === story.shardId && Number(fragment.pool) === 0 ? story.paid : fragment.pool); return (
                  <>
                    <mask id={`shard-surface-${fragment.id}`} style={{ maskType: "alpha" }}>
                      <use href={`#shard-art-${fragment.id}`} />
                    </mask>
                    <g aria-hidden="true" className="kintsugi-seam" mask={`url(#shard-surface-${fragment.id})`}>
                      <polygon className="g-seam-halo" points={points(fragment.polygon)} strokeWidth={w * 3.2} />
                      <polygon className="seam-shadow" points={points(fragment.polygon)} strokeWidth={w + 1.5} />
                      <g filter="url(#seam-grain)">
                        <polygon className="seam-metal" points={points(fragment.polygon)} strokeWidth={w} />
                        <polygon className="seam-edge" points={points(fragment.polygon)} strokeWidth={w * 0.45} />
                      </g>
                      <polygon className="seam-glint" pathLength={100} points={points(fragment.polygon)} strokeWidth={w * 0.55} />
                    </g>
                  </>
                ); })() : null}
              </g>
            ))}
          </svg>
          <figcaption className="g-note" data-show={!!hovered}>
            {hovered ? (
              <>
                <span className="g-note-id">Shard {pad(hovered.id)}</span>
                <span className="g-note-dot" data-tone={tone(hovered)} />
                <span>
                  {label(hovered)}
                  {hovered.published && hovered.endEpoch !== undefined && hovered.status !== "BROKEN" ? ` · ends at epoch ${hovered.endEpoch}` : ""}
                </span>
              </>
            ) : null}
          </figcaption>
        </figure>

        <aside className="g-card" aria-label="Shard details" key={selected.id}>
          <div className="g-card-top">
            <div className="g-thumb" data-tone={tone(selected)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img alt="" src={`/art/shards/${selected.slug}.png`} />
            </div>
            <div>
              <p className="g-card-kicker">Shard {pad(selected.id)} of 12</p>
              <h2 className="g-card-title">{selected.published ? `Shard ${pad(selected.id)}` : "A drawn piece"}</h2>
              <span className="g-badge" data-tone={tone(selected)}>{label(selected)}</span>
            </div>
          </div>

          {selected.published ? (
            <>
              <dl className="g-facts">
                <div><dt>Storage ends</dt><dd>epoch {selected.endEpoch ?? "—"}</dd></div>
                <div><dt>Rescue pool</dt><dd>{selected.pool} <small>USDC</small></dd></div>
                <div><dt>Patrons</dt><dd>{selected.patrons}</dd></div>
                <div><dt>Network</dt><dd>Walrus {manifest.network}</dd></div>
              </dl>

              <ol className="g-timeline" aria-label="Life of this shard">
                <li data-done="true"><b>Stored</b><span>Morse revision 0 on Walrus</span></li>
                <li data-done={selected.status === "BROKEN" || selected.status === "RESTORED"}><b>Broken</b><span>storage deleted or expired</span></li>
                <li data-done={selected.status === "RESTORED"} data-gold={selected.status === "RESTORED"}><b>Restored</b><span>same blob ID, new revision, paid on Arc</span></li>
              </ol>

              <div className="g-actions">
                {selected.status === "RESTORED" ? (
                  <button className="k-btn k-btn-primary" onClick={() => setVerificationOpen(true)} type="button">
                    Verify the gold seam <span aria-hidden="true" className="k-btn-arrow">→</span>
                  </button>
                ) : null}
                <Link className="k-btn k-btn-line" href={`/fragment/${selected.id}`}>
                  {selected.status === "BROKEN" ? "Return this shard" : "Sponsor this shard"}
                </Link>
              </div>
              <div className="g-actions-row">
                {selected.status !== "BROKEN" ? (
                  <a className="g-download" download={`${selected.slug}.png`} href={blobUrl(selected.originalBlobId)} rel="noreferrer" target="_blank">
                    Download a copy ↓
                  </a>
                ) : <span />}
              <button className="g-refresh" disabled={refreshing || usingMockManifest} onClick={() => void loadLiveState(true)} type="button">
                {usingMockManifest ? "Preview data" : refreshing ? "Reading the chain…" : "Refresh live state"}
              </button>
              </div>
            </>
          ) : (
            <p className="g-drawn">
              This piece is part of the drawing, but it was never uploaded to Walrus, so it cannot die or be rescued.
              In this submission only shard {pad(fragments.find((f) => f.published)?.id ?? 7)} lives on chain.
              <button className="k-btn k-btn-line g-jump" onClick={() => setSelectedId(fragments.find((f) => f.published)?.id ?? 7)} type="button">
                Show the live shard
              </button>
            </p>
          )}
        </aside>
      </div>

      {verificationOpen ? (
        <div aria-label="Gold seam verification" aria-modal="true" className="seam-overlay g-overlay" role="dialog" onClick={(e) => e.target === e.currentTarget && setVerificationOpen(false)}>
          <div className="seam-dossier g-dossier">
            <div className="mb-5 flex justify-end">
              <button className="g-close" onClick={() => setVerificationOpen(false)} type="button">
                Close <span aria-hidden="true">×</span>
              </button>
            </div>
            <SeamVerification fragmentId={selected.id} />
          </div>
        </div>
      ) : null}
    </section>
  );
}
