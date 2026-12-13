"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

import { centroidOf, outlineOf, pointsAttr } from "@/lib/shard-geometry";
import polygonData from "@/public/art/polygons.json";

interface Piece {
  id: number;
  slug: string;
  polygon: [number, number][];
  bbox: { x: number; y: number; w: number; h: number };
}

const pieces = (polygonData.fragments as unknown as Piece[]).slice().sort((a, b) => a.id - b.id);
const CENTER: [number, number] = [605, 640];

/**
 * The vessel assembles from scattered shards, then shard 07's seam is drawn along its exact edge.
 * Scrolling past the hero opens the cracks slightly; the pointer tilts the bowl.
 */
export function HeroVessel({ liveId = 7 }: { liveId?: number }) {
  const [assembled, setAssembled] = useState(false);
  const [seam, setSeam] = useState(false);
  const [settled, setSettled] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timers = [
      setTimeout(() => setAssembled(true), 150),
      setTimeout(() => setSeam(true), 2300),
      setTimeout(() => setSettled(true), 3200),
    ];
    return () => timers.forEach(clearTimeout);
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
        el.style.setProperty("--tilt-x", `${(-y * 5).toFixed(2)}deg`);
        el.style.setProperty("--tilt-y", `${(x * 7).toFixed(2)}deg`);
      });
    };
    const scroll = () => {
      const spread = Math.min(1, Math.max(0, window.scrollY / (window.innerHeight * 0.8)));
      el.style.setProperty("--spread", spread.toFixed(3));
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("scroll", scroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="k-hero-vessel" data-assembled={assembled} data-seam={seam} data-settled={settled} ref={wrap}>
      <div aria-hidden="true" className="k-hero-light" />
      <div aria-hidden="true" className="k-hero-floor" />
      <svg aria-label="The Kintsugi vessel in twelve shards. Shard 07 carries a gold seam." className="k-hero-svg" role="img" viewBox="170 270 870 780">
        <defs>
          {pieces.map((piece) => (
            <clipPath id={`hero-clip-${piece.id}`} key={piece.id}>
              <polygon points={pointsAttr(piece.polygon)} />
            </clipPath>
          ))}
          <linearGradient id="hero-gold" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#f1e2b4" />
            <stop offset="0.35" stopColor="#c9a24f" />
            <stop offset="0.7" stopColor="#e3c983" />
            <stop offset="1" stopColor="#7a5a22" />
          </linearGradient>
        </defs>
        {pieces.map((piece, index) => {
          const outline = outlineOf(piece.id);
          const [cx, cy] = centroidOf(outline.length ? outline : piece.polygon);
          const dx = cx - CENTER[0];
          const dy = cy - CENTER[1];
          const len = Math.hypot(dx, dy) || 1;
          const ux = dx / len;
          const uy = dy / len;
          const style = {
            "--dx": `${(ux * 90).toFixed(1)}px`,
            "--dy": `${(uy * 90 + 30).toFixed(1)}px`,
            "--ux": ux.toFixed(3),
            "--uy": uy.toFixed(3),
            "--rot": `${(index % 2 ? 1 : -1) * (5 + (index % 4) * 2)}deg`,
            "--i": index,
            transformOrigin: `${cx.toFixed(1)}px ${cy.toFixed(1)}px`,
          } as CSSProperties;
          const live = piece.id === liveId;
          const edge = pointsAttr(outline.length ? outline : piece.polygon);
          return (
            <g className="k-hero-piece" data-live={live} key={piece.id} style={style}>
              <image
                clipPath={`url(#hero-clip-${piece.id})`}
                height={piece.bbox.h}
                href={`/art/shards/${piece.slug}.png`}
                preserveAspectRatio="none"
                width={piece.bbox.w}
                x={piece.bbox.x}
                y={piece.bbox.y}
              />
              <polygon className="k-hero-edge" points={edge} />
              {live ? (
                <>
                  <polygon className="k-hero-seam-glow" pathLength={100} points={edge} />
                  <polygon className="k-hero-seam" pathLength={100} points={edge} stroke="url(#hero-gold)" />
                  <polygon className="k-hero-glint" pathLength={100} points={edge} />
                </>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
