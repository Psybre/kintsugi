"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import polygonData from "@/public/art/polygons.json";

type FragmentStatus = "ALIVE" | "BROKEN" | "RESTORED";

interface FragmentPolygon {
  id: number;
  slug: string;
  polygon: [number, number][];
  bbox: { x: number; y: number; w: number; h: number };
}

interface FragmentView extends FragmentPolygon {
  status: FragmentStatus;
  endEpoch: number;
  pool: string;
  patrons: number;
}

const fragments = (polygonData.fragments as unknown as FragmentPolygon[]).map<FragmentView>((fragment) => ({
  ...fragment,
  status: "ALIVE",
  endEpoch: fragment.id <= 6 ? 212 : 216,
  pool: fragment.id === 7 ? "3.00" : "0.00",
  patrons: fragment.id === 7 ? 2 : 0,
}));

function points(polygon: [number, number][]): string {
  return polygon.map(([x, y]) => `${x},${y}`).join(" ");
}

export function Vessel() {
  const [selectedId, setSelectedId] = useState(7);
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const selected = useMemo(() => fragments.find(({ id }) => id === selectedId) ?? fragments[0]!, [selectedId]);
  const hovered = hoveredId ? fragments.find(({ id }) => id === hoveredId) : undefined;

  return (
    <section className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="lacquer-panel relative aspect-square overflow-hidden rounded-sm">
        <svg
          aria-label="Kintsugi vessel split into twelve interactive shards"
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
              aria-label={`Shard ${fragment.id}, ${fragment.status.toLowerCase()}, dies at epoch ${fragment.endEpoch}`}
              className="group cursor-pointer focus:outline-none"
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
              <image
                clipPath={`url(#shard-clip-${fragment.id})`}
                height={fragment.bbox.h}
                href={`/art/shards/${fragment.slug}.png`}
                preserveAspectRatio="none"
                width={fragment.bbox.w}
                x={fragment.bbox.x}
                y={fragment.bbox.y}
              />
              <polygon
                className={`fill-transparent stroke-transparent stroke-[5] transition duration-300 group-hover:fill-gold/5 group-hover:stroke-gold/70 ${
                  selectedId === fragment.id ? "stroke-gold/55" : ""
                }`}
                points={points(fragment.polygon)}
              />
            </g>
          ))}
        </svg>
        {hovered ? (
          <div className="pointer-events-none absolute left-5 top-5 border border-gold/25 bg-lacquer/90 px-4 py-3 text-xs shadow-gold backdrop-blur">
            <span className="text-gold">Shard {String(hovered.id).padStart(2, "0")}</span>
            <span className="mx-2 text-parchment/25">·</span>
            <span className="text-parchment/65">dies at epoch {hovered.endEpoch}</span>
          </div>
        ) : null}
      </div>

      <aside className="lacquer-panel rounded-sm p-7 lg:sticky lg:top-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[0.65rem] uppercase tracking-[0.24em] text-gold/75">Selected piece</p>
            <h2 className="mt-2 font-serif text-4xl text-parchment">Shard {String(selected.id).padStart(2, "0")}</h2>
          </div>
          <span className="rounded-full border border-emerald-300/20 bg-emerald-300/5 px-3 py-1 text-[0.65rem] tracking-widest text-emerald-200">
            {selected.status}
          </span>
        </div>
        <dl className="mt-8 divide-y divide-parchment/10 text-sm">
          <div className="flex justify-between py-4"><dt className="text-parchment/45">Death epoch</dt><dd>{selected.endEpoch}</dd></div>
          <div className="flex justify-between py-4"><dt className="text-parchment/45">Rescue pool</dt><dd>{selected.pool} USDC</dd></div>
          <div className="flex justify-between py-4"><dt className="text-parchment/45">Patrons</dt><dd>{selected.patrons}</dd></div>
        </dl>
        <Link
          className="mt-7 flex w-full items-center justify-center border border-gold/40 px-4 py-3 text-xs uppercase tracking-[0.22em] text-gold transition hover:bg-gold hover:text-lacquer"
          href={`/fragment/${selected.id}`}
        >
          Open shard
        </Link>
      </aside>
    </section>
  );
}
