"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import { Lines, Mark, Reveal } from "@/components/landing/reveal";
import { centroidOf, fracture07, outlineOf, pointsAttr, type Pt } from "@/lib/shard-geometry";
import { short, story } from "@/lib/story-facts";
import polygonData from "@/public/art/polygons.json";

interface Piece {
  id: number;
  slug: string;
  bbox: { x: number; y: number; w: number; h: number };
}

const piece = (polygonData.fragments as unknown as Piece[]).find((p) => p.id === story.shardId)!;
const outline = outlineOf(piece.id);
const rim = pointsAttr(outline);
const [ox, oy] = centroidOf(outline);
const xs = outline.map(([x]) => x);
const ys = outline.map(([, y]) => y);
const left = Math.min(...xs);
const width = Math.max(...xs) - left;
// Frame the shard on its bounding-box centre (the vertex average leans toward the dense corner).
const bx = left + width / 2;
const by = (Math.min(...ys) + Math.max(...ys)) / 2;
const VIEW = `${(bx - 185).toFixed(0)} ${(by - 150).toFixed(0)} 370 300`;
const crackPath = (p: Pt[]) => `M${p.map(([x, y]) => `${x} ${y}`).join(" L")}`;

// Where each fragment drifts when the storage is deleted: away from the centre, falling a little.
const cells = fracture07.cells.map((cell, i) => {
  const [cx, cy] = centroidOf(cell);
  const dx = cx - ox;
  const dy = cy - oy;
  const len = Math.hypot(dx, dy) || 1;
  const dist = 46 + (i % 3) * 16;
  return {
    points: pointsAttr(cell),
    style: {
      "--dx": `${((dx / len) * dist).toFixed(1)}px`,
      "--dy": `${((dy / len) * dist + 34).toFixed(1)}px`,
      "--r": `${(i % 2 ? 1 : -1) * (8 + (i % 4) * 5)}deg`,
      "--i": i,
      transformOrigin: `${cx.toFixed(1)}px ${cy.toFixed(1)}px`,
    } as CSSProperties,
  };
});

const steps = [
  {
    key: "stored",
    kicker: "Stored",
    meta: `lease · epoch ${story.certifiedEpoch} → ${story.endEpoch}`,
    title: "A shard goes to Walrus with a death date.",
    body: "Shard 07 is uploaded to Walrus mainnet for two epochs. Its blob ID is computed from its bytes: change one pixel and the ID changes. The lease and its end are public on Sui.",
  },
  {
    key: "pledged",
    kicker: "Pledged",
    meta: `pool · ${story.paid} USDC`,
    title: "Patrons put gold on the table.",
    body: "Two patrons pledge 1 USDC each on Arc. The money waits in the shard's rescue pool for whoever brings it back if it is ever lost.",
  },
  {
    key: "forgotten",
    kicker: "Forgotten",
    meta: "storage object · deleted",
    title: "Then Walrus forgets it.",
    body: "The storage object is deleted. Nothing here is simulated: the Sui object behind the shard no longer exists, and the network stops keeping its bytes.",
  },
  {
    key: "returned",
    kicker: "Returned",
    meta: "blob ID · match",
    title: "Someone remembered.",
    body: "A rescuer who kept a copy uploads it. Same bytes, same blob ID: proof that it is the original piece. A shard cut from another vessel yields another ID and is turned away.",
  },
  {
    key: "mended",
    kicker: "Mended in gold",
    meta: "Morse · revision 1",
    title: "The repair becomes the most visible part.",
    body: "Morse records the return as revision 1, beside the untouched revision 0. Arc releases the pool to the rescuer, and the cracks are filled with gold.",
  },
] as const;

/** Five-act, scroll-driven account of shard 07's real rescue. The stage is sticky; the acts scroll past it. */
export function ShardStory() {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLElement | null)[]>([]);
  const stepsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.index));
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    refs.current.forEach((el) => el && io.observe(el));
    const el = stepsRef.current;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        const p = (window.innerHeight * 0.5 - r.top) / r.height;
        el.style.setProperty("--k-rail", Math.min(1, Math.max(0, p)).toFixed(3));
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  const step = steps[active]!;

  return (
    <section aria-labelledby="story-title" className="k-section k-story" id="story">
      <Mark label="One shard, on chain" n="II" />
      <header className="k-story-head">
        <Lines
          className="k-h2"
          id="story-title"
          lines={["Shard 07 died on Saturday.", <em key="b">Someone brought it back.</em>]}
        />
        <Reveal delay={200}>
          <p className="k-body">
            Every step below happened on Walrus mainnet and the Arc testnet contract, and every value is a public
            record. Scroll to replay it.
          </p>
        </Reveal>
      </header>

      <div className="k-story-grid">
        <div className="k-story-sticky">
          <div className="k-stage" data-step={step.key}>
            <div aria-hidden="true" className="k-stage-light" />
            <div aria-hidden="true" className="k-stage-ticks"><i /><i /><i /><i /></div>
            <p aria-hidden="true" className="k-stage-meta">
              <span>shard {String(story.shardId).padStart(2, "0")} · walrus {story.storageNetwork}</span>
              <b>{step.meta}</b>
            </p>
            <svg aria-label={`Shard ${story.shardId}: ${step.kicker}`} role="img" viewBox={VIEW}>
              <defs>
                <clipPath id="story-rim"><polygon points={rim} /></clipPath>
                {cells.map((cell, i) => (
                  <clipPath id={`story-cell-${i}`} key={i}><polygon points={cell.points} /></clipPath>
                ))}
                <linearGradient id="story-gold" x1="0" x2="1" y1="0" y2="1">
                  <stop offset="0" stopColor="#f1e2b4" />
                  <stop offset="0.35" stopColor="#c9a24f" />
                  <stop offset="0.7" stopColor="#e3c983" />
                  <stop offset="1" stopColor="#7a5a22" />
                </linearGradient>
                <linearGradient id="story-scan" x1="0" x2="1" y1="0" y2="0">
                  <stop offset="0" stopColor="#ece5d6" stopOpacity="0" />
                  <stop offset="0.85" stopColor="#ece5d6" stopOpacity="0.22" />
                  <stop offset="1" stopColor="#ece5d6" stopOpacity="0.7" />
                </linearGradient>
              </defs>

              <polygon className="k-ghost" points={rim} />

              {cells.map((cell, i) => (
                <g className="k-cell" key={i} style={cell.style}>
                  <image
                    clipPath={`url(#story-cell-${i})`}
                    height={piece.bbox.h}
                    href={`/art/shards/${piece.slug}.png`}
                    preserveAspectRatio="none"
                    width={piece.bbox.w}
                    x={piece.bbox.x}
                    y={piece.bbox.y}
                  />
                </g>
              ))}

              <g clipPath="url(#story-rim)">
                <rect
                  className="k-scan"
                  height={piece.bbox.h + 20}
                  style={{ "--scan-w": `${width.toFixed(0)}px` } as CSSProperties}
                  width="46"
                  x={left - 46}
                  y={piece.bbox.y - 10}
                  fill="url(#story-scan)"
                />
              </g>

              <polygon className="k-outline" pathLength={100} points={rim} />

              {fracture07.cracks.map((crack, i) => (
                <path className="k-crack-dark" d={crackPath(crack)} key={`d${i}`} pathLength={100} style={{ "--i": i } as CSSProperties} />
              ))}

              <image
                className="k-foreign"
                height="142"
                href="/art/foreign-shard.png"
                preserveAspectRatio="xMidYMid meet"
                width="260"
                x={(bx - 130).toFixed(0)}
                y={(by - 71).toFixed(0)}
              />

              {fracture07.cracks.map((crack, i) => (
                <path className="k-crack-glow" d={crackPath(crack)} key={`g${i}`} pathLength={100} style={{ "--i": i } as CSSProperties} />
              ))}
              {fracture07.cracks.map((crack, i) => (
                <path className="k-crack-gold" d={crackPath(crack)} key={`c${i}`} pathLength={100} stroke="url(#story-gold)" style={{ "--i": i } as CSSProperties} />
              ))}
              <polygon className="k-rim-glow" pathLength={100} points={rim} />
              <polygon className="k-rim-gold" pathLength={100} points={rim} stroke="url(#story-gold)" />
              <polygon className="k-rim-glint" pathLength={100} points={rim} />
            </svg>
          </div>

          <div aria-live="polite" className="k-caption">
            <dl className="k-cap" data-show={step.key === "stored"}>
              <div style={{ gridColumn: "1 / -1" }}>
                <dt>Blob ID, derived from the bytes</dt>
                <dd>{story.blobId}</dd>
              </div>
              <div>
                <dt>Storage lease, in epochs</dt>
                <dd className="k-lease"><span>{story.certifiedEpoch}</span><i /><span>{story.endEpoch}</span></dd>
              </div>
            </dl>
            <dl className="k-cap" data-show={step.key === "pledged"}>
              <div>
                <dt>Pledges on Arc</dt>
                <dd>
                  <p className="k-ticket"><span>Patron A</span><span>+1.00</span></p>
                  <p className="k-ticket"><span>Patron B</span><span>+1.00</span></p>
                </dd>
              </div>
              <div>
                <dt>Rescue pool</dt>
                <dd className="k-serif">{story.paid}<small>USDC</small></dd>
              </div>
            </dl>
            <dl className="k-cap" data-show={step.key === "forgotten"}>
              <div>
                <dt>Storage object on Sui</dt>
                <dd className="k-struck">{short(story.originalObject, 10, 6)}</dd>
              </div>
              <div>
                <dt>State</dt>
                <dd className="no">Deleted, bytes no longer kept</dd>
              </div>
            </dl>
            <dl className="k-cap" data-show={step.key === "returned"}>
              <div>
                <dt>Original blob ID</dt>
                <dd>{short(story.blobId, 10, 6)}</dd>
              </div>
              <div>
                <dt>Returned copy</dt>
                <dd className="ok">{short(story.blobId, 10, 6)} · match</dd>
              </div>
              <div>
                <dt>Foreign shard</dt>
                <dd className="no">Other ID · rejected</dd>
              </div>
            </dl>
            <dl className="k-cap" data-show={step.key === "mended"}>
              <div>
                <dt>Paid to the rescuer</dt>
                <dd className="k-serif">{story.paid}<small>USDC</small></dd>
              </div>
              <div>
                <dt>Rescuer</dt>
                <dd>{short(story.rescuer)}</dd>
              </div>
              <div>
                <dt>Morse history</dt>
                <dd>rev 0 → <span className="ok">rev 1</span></dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="k-story-steps" ref={stepsRef}>
          <div aria-hidden="true" className="k-rail"><i /></div>
          {steps.map((s, i) => (
            <article
              className="k-step"
              data-active={i === active}
              data-index={i}
              key={s.key}
              ref={(el) => {
                refs.current[i] = el;
              }}
            >
              <p className="k-step-kicker">
                <span>{String(i + 1).padStart(2, "0")}</span> {s.kicker}
              </p>
              <h3 className="k-step-title">{s.title}</h3>
              <p className="k-step-body">{s.body}</p>
              {s.key === "mended" ? (
                <Link className="k-link" href={`/verify/${story.shardId}`} style={{ marginTop: "1.6rem", alignSelf: "flex-start" }}>
                  Verify the seam yourself <span aria-hidden="true">→</span>
                </Link>
              ) : null}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
