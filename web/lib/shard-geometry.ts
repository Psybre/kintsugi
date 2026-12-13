// Exact shard silhouettes, traced from each PNG's alpha (the Voronoi polygons run past the bowl's edge),
// plus a fixed fracture of shard 07 used by the landing story. Generated once from art/out; data only.
import fracture from "@/lib/shard-07-fracture.json";
import outlines from "@/lib/shard-outlines.json";

export type Pt = [number, number];

export const outlineOf = (id: number): Pt[] => ((outlines as unknown as Record<string, Pt[]>)[String(id)] ?? []);
export const pointsAttr = (p: Pt[]) => p.map(([x, y]) => `${x},${y}`).join(" ");
export const centroidOf = (p: Pt[]): Pt => p.reduce<Pt>(([x, y], [a, b]) => [x + a / p.length, y + b / p.length], [0, 0]);

export const fracture07 = fracture as unknown as { cells: Pt[][]; cracks: Pt[][] };
