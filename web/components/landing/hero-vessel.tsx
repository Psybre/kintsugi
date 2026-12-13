"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

import polygonData from "@/public/art/polygons.json";

interface Piece {
  id: number;
  slug: string;
  polygon: [number, number][];
  bbox: { x: number; y: number; w: number; h: number };
}

const pieces = (polygonData.fragments as unknown as Piece[]).slice().sort((a, b) => a.id - b.id);
const CENTER: [number, number] = [605, 640];
const pts = (p: [number, number][]) => p.map(([x, y]) => `${x},${y}`).join(" ");
const centroid = (p: [number, number][]) =>
  p.reduce<[number, number]>(([x, y], [a, b]) => [x + a / p.length, y + b / p.length], [0, 0]);

/**
 * The vessel assembles from scattered shards on load, then shard 07's gold seam is drawn.
 * Pointer movement tilts it slightly. Other shards stay quiet; shard 07 is the live one.
 */
export function HeroVessel({ liveId = 7 }: { liveId?: number }) {
  const [assembled, setAssembled] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setAssembled(true), 120);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const el = wrap.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const move = (event: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const x = event.clientX / window.innerWidth - 0.5;
        const y = event.clientY / window.innerHeight - 0.5;
        el.style.setProperty("--tilt-x", `${(-y * 6).toFixed(2)}deg`);
        el.style.setProperty("--tilt-y", `${(x * 8).toFixed(2)}deg`);
        el.style.setProperty("--glow-x", `${50 + x * 18}%`);
        el.style.setProperty("--glow-y", `${45 + y * 14}%`);
      });
    };
    window.addEventListener("pointermove", move);
    return () => {
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="k-hero-vessel" data-assembled={assembled} ref={wrap}>
      <div aria-hidden="true" className="k-hero-glow" />
      <svg aria-label="The Kintsugi vessel, twelve shards. Shard 07 carries a gold seam." className="k-hero-svg" role="img" viewBox="150 250 910 810">
        <defs>
          {pieces.map((piece) => (
            <clipPath id={`hero-clip-${piece.id}`} key={piece.id}>
              <polygon points={pts(piece.polygon)} />
            </clipPath>
          ))}
          <linearGradient id="hero-gold" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#f6e3a1" />
            <stop offset="0.45" stopColor="#d4af37" />
            <stop offset="1" stopColor="#8a6a1c" />
          </linearGradient>
        </defs>
        {pieces.map((piece, index) => {
          const [cx, cy] = centroid(piece.polygon);
          const dx = cx - CENTER[0];
          const dy = cy - CENTER[1];
          const len = Math.hypot(dx, dy) || 1;
          const style = {
            "--dx": `${((dx / len) * 70).toFixed(1)}px`,
            "--dy": `${((dy / len) * 70).toFixed(1)}px`,
            "--rot": `${(index % 2 ? 1 : -1) * (4 + (index % 5))}deg`,
            "--i": index,
            transformOrigin: `${cx.toFixed(1)}px ${cy.toFixed(1)}px`,
          } as CSSProperties;
          const live = piece.id === liveId;
          return (
            <g className="k-hero-piece" data-live={live} key={piece.id} style={style}>
              <image
                id={`hero-img-${piece.id}`}
                clipPath={`url(#hero-clip-${piece.id})`}
                height={piece.bbox.h}
                href={`/art/shards/${piece.slug}.png`}
                preserveAspectRatio="none"
                width={piece.bbox.w}
                x={piece.bbox.x}
                y={piece.bbox.y}
              />
              <polygon className="k-hero-edge" points={pts(piece.polygon)} />
              {live ? (
                <>
                  {/* The polygon runs past the bowl's silhouette; the shard's own alpha keeps the seam on the ceramic. */}
                  <mask id={`hero-surface-${piece.id}`} style={{ maskType: "alpha" }}>
                    <use href={`#hero-img-${piece.id}`} />
                  </mask>
                  <g mask={`url(#hero-surface-${piece.id})`}>
                    <polygon className="k-hero-seam-glow" pathLength={100} points={pts(piece.polygon)} />
                    <polygon className="k-hero-seam" pathLength={100} points={pts(piece.polygon)} stroke="url(#hero-gold)" />
                    <polygon className="k-hero-glint" pathLength={100} points={pts(piece.polygon)} />
                  </g>
                </>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
