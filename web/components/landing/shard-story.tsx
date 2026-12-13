"use client";

import { useEffect, useRef, useState } from "react";

import polygonData from "@/public/art/polygons.json";
import { short, story } from "@/lib/story-facts";

interface Piece {
  id: number;
  slug: string;
  polygon: [number, number][];
  bbox: { x: number; y: number; w: number; h: number };
}

const piece = (polygonData.fragments as unknown as Piece[]).find((p) => p.id === story.shardId)!;
const local = piece.polygon.map(([x, y]) => `${x - piece.bbox.x},${y - piece.bbox.y}`).join(" ");

const steps = [
  {
    key: "stored",
    kicker: "Stored",
    title: "A shard goes to Walrus with a death date.",
    body: "Shard 07 is uploaded to Walrus mainnet for two epochs. Its blob ID is computed from its bytes: change a single pixel and the ID changes. The lease, and its end, are public on Sui.",
  },
  {
    key: "pledged",
    kicker: "Pledged",
    title: "Patrons put gold on the table.",
    body: "Two patrons pledge 1 USDC each on Arc. The money sits in the shard's rescue pool, waiting for whoever brings it back if it is ever lost.",
  },
  {
    key: "forgotten",
    kicker: "Forgotten",
    title: "Then Walrus forgets it.",
    body: "The storage object is deleted. Not an animation: the Sui object behind the shard no longer exists, and the network stops keeping its bytes.",
  },
  {
    key: "returned",
    kicker: "Returned",
    title: "Someone remembered.",
    body: "A rescuer who kept a copy uploads it. Same bytes, same blob ID: proof it is the original piece. A shard from another vessel produces another ID and is rejected.",
  },
  {
    key: "mended",
    kicker: "Mended in gold",
    title: "The repair becomes the most visible part.",
    body: "Morse records the return as revision 1, next to the untouched revision 0. Arc releases the pool to the rescuer. The seam is drawn in gold; its weight comes from the reward.",
  },
] as const;

/** Five-act, scroll-driven story of shard 07's real rescue. The visual is sticky; the text steps scroll past it. */
export function ShardStory() {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLElement | null)[]>([]);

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
    return () => io.disconnect();
  }, []);

  const step = steps[active]!.key;

  return (
    <section aria-labelledby="story-title" className="k-section k-story" id="story">
      <header className="k-section-head">
        <p className="k-eyebrow">The story of one shard · real, on-chain</p>
        <h2 className="k-h2" id="story-title">
          Shard 07 died on Saturday.
          <br />
          <em>Someone brought it back.</em>
        </h2>
      </header>

      <div className="k-story-grid">
        <div className="k-story-sticky">
          <div className="k-story-stage" data-step={step}>
            <div aria-hidden="true" className="k-story-halo" />
            <div className="k-story-shard" style={{ aspectRatio: `${piece.bbox.w} / ${piece.bbox.h}` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img alt={`Shard ${story.shardId}`} className="k-story-img" src={`/art/shards/${piece.slug}.png`} />
              <svg aria-hidden="true" className="k-story-overlay" preserveAspectRatio="none" viewBox={`0 0 ${piece.bbox.w} ${piece.bbox.h}`}>
                <defs>
                  <linearGradient id="story-gold" x1="0" x2="1" y1="0" y2="1">
                    <stop offset="0" stopColor="#f6e3a1" />
                    <stop offset="0.5" stopColor="#d4af37" />
                    <stop offset="1" stopColor="#8a6a1c" />
                  </linearGradient>
                </defs>
                <polygon className="k-story-ghost" points={local} />
                <polyline className="k-story-crack" points={crack()} />
                <polygon className="k-story-seam-glow" pathLength={100} points={local} />
                <polygon className="k-story-seam" pathLength={100} points={local} stroke="url(#story-gold)" />
              </svg>
            </div>

            <div className="k-story-hud">
              <div className="k-hud" data-show={step === "stored"}>
                <span className="k-hud-label">Blob ID</span>
                <code className="k-mono k-type">{story.blobId}</code>
                <span className="k-hud-label mt">Storage lease · epochs</span>
                <div className="k-lease">
                  <span>{story.certifiedEpoch}</span>
                  <div className="k-lease-bar"><i /></div>
                  <span>{story.endEpoch}</span>
                </div>
              </div>
              <div className="k-hud" data-show={step === "pledged"}>
                <div className="k-chip k-chip-a">+1.00 USDC · patron A</div>
                <div className="k-chip k-chip-b">+1.00 USDC · patron B</div>
                <span className="k-hud-label mt">Rescue pool on Arc</span>
                <strong className="k-pool">2.00 <small>USDC</small></strong>
              </div>
              <div className="k-hud" data-show={step === "forgotten"}>
                <span className="k-hud-label">Sui object</span>
                <code className="k-mono k-struck">{short(story.originalObject, 10, 6)}</code>
                <span className="k-hud-tag k-hud-tag-red">deleted</span>
              </div>
              <div className="k-hud" data-show={step === "returned"}>
                <span className="k-hud-label">Original</span>
                <code className="k-mono">{short(story.blobId, 14, 8)}</code>
                <span className="k-hud-label mt">Returned copy</span>
                <code className="k-mono k-match">{short(story.blobId, 14, 8)}</code>
                <span className="k-hud-tag k-hud-tag-gold">same blob ID ✓</span>
                <span className="k-hud-tag k-hud-tag-red mt-s">foreign shard ✕ rejected</span>
              </div>
              <div className="k-hud" data-show={step === "mended"}>
                <span className="k-hud-label">Gold seam</span>
                <strong className="k-seam-label">
                  {short(story.rescuer)} · {story.paid} USDC · {story.patrons} patrons
                </strong>
                <span className="k-hud-label mt">Morse</span>
                <span className="k-revs"><b>rev 0</b> original <i>→</i> <b className="gold">rev 1</b> restored</span>
              </div>
            </div>
          </div>
          <ol aria-hidden="true" className="k-story-dots">
            {steps.map((s, i) => (
              <li data-active={i === active} key={s.key} />
            ))}
          </ol>
        </div>

        <div className="k-story-steps">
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
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function crack(): string {
  const { w, h } = piece.bbox;
  return [
    [w * 0.18, h * 0.08],
    [w * 0.42, h * 0.36],
    [w * 0.33, h * 0.52],
    [w * 0.61, h * 0.7],
    [w * 0.55, h * 0.95],
  ]
    .map(([x, y]) => `${x!.toFixed(1)},${y!.toFixed(1)}`)
    .join(" ");
}
