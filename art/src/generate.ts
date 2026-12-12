import { createCanvas, type Canvas, type SKRSContext2D } from "@napi-rs/canvas";
import { Delaunay } from "d3-delaunay";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SIZE = 1200;
const SHARD_COUNT = 12;
const DEFAULT_SEED = "kintsugi-1";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUTPUT = join(ROOT, "out");

type Point = [number, number];

interface PolygonRecord {
  id: number;
  slug: string;
  polygon: Point[];
  bbox: { x: number; y: number; w: number; h: number };
  file: string;
}

function xmur3(value: string): () => number {
  let hash = 1779033703 ^ value.length;
  for (let index = 0; index < value.length; index += 1) {
    hash = Math.imul(hash ^ value.charCodeAt(index), 3432918353);
    hash = (hash << 13) | (hash >>> 19);
  }
  return () => {
    hash = Math.imul(hash ^ (hash >>> 16), 2246822507);
    hash = Math.imul(hash ^ (hash >>> 13), 3266489909);
    return (hash ^= hash >>> 16) >>> 0;
  };
}

function mulberry32(seed: number): () => number {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function randomFor(seed: string): () => number {
  return mulberry32(xmur3(seed)());
}

function vesselPath(context: SKRSContext2D): void {
  context.beginPath();
  context.moveTo(218, 385);
  context.bezierCurveTo(238, 720, 346, 941, 600, 982);
  context.bezierCurveTo(854, 941, 962, 720, 982, 385);
  context.bezierCurveTo(849, 330, 351, 330, 218, 385);
  context.closePath();
}

function drawVessel(seed: string): Canvas {
  const random = randomFor(seed);
  const canvas = createCanvas(SIZE, SIZE);
  const context = canvas.getContext("2d");

  context.save();
  vesselPath(context);
  context.clip();

  const glaze = context.createRadialGradient(485, 440, 60, 610, 625, 620);
  glaze.addColorStop(0, "#435f68");
  glaze.addColorStop(0.36, "#173842");
  glaze.addColorStop(0.74, "#09242d");
  glaze.addColorStop(1, "#031218");
  context.fillStyle = glaze;
  context.fillRect(0, 0, SIZE, SIZE);

  const reflectedLight = context.createLinearGradient(250, 380, 900, 900);
  reflectedLight.addColorStop(0, "rgba(178,224,222,0.34)");
  reflectedLight.addColorStop(0.3, "rgba(64,118,124,0.08)");
  reflectedLight.addColorStop(0.62, "rgba(0,0,0,0.16)");
  reflectedLight.addColorStop(1, "rgba(0,0,0,0.55)");
  context.fillStyle = reflectedLight;
  context.fillRect(0, 0, SIZE, SIZE);

  for (let index = 0; index < 8_500; index += 1) {
    const x = Math.floor(random() * SIZE);
    const y = Math.floor(330 + random() * 660);
    const light = random() > 0.52;
    const alpha = 0.012 + random() * 0.045;
    const radius = 0.3 + random() * 2.2;
    context.fillStyle = light
      ? `rgba(205,232,225,${alpha.toFixed(4)})`
      : `rgba(0,8,12,${(alpha * 1.4).toFixed(4)})`;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  context.strokeStyle = "rgba(190,226,220,0.2)";
  context.lineWidth = 3;
  for (let band = 0; band < 9; band += 1) {
    context.beginPath();
    context.ellipse(600, 450 + band * 61, 360 - band * 15, 45 + band * 4, 0, 0, Math.PI);
    context.stroke();
  }
  context.restore();

  const rim = context.createLinearGradient(220, 340, 980, 430);
  rim.addColorStop(0, "#17333a");
  rim.addColorStop(0.48, "#719092");
  rim.addColorStop(1, "#0a2028");
  context.fillStyle = rim;
  context.beginPath();
  context.ellipse(600, 385, 382, 94, 0, 0, Math.PI * 2);
  context.fill();

  const well = context.createRadialGradient(560, 366, 30, 610, 395, 335);
  well.addColorStop(0, "#31515a");
  well.addColorStop(0.55, "#102c35");
  well.addColorStop(1, "#020b10");
  context.fillStyle = well;
  context.beginPath();
  context.ellipse(600, 391, 343, 66, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "rgba(211,229,220,0.4)";
  context.lineWidth = 5;
  context.stroke();

  context.strokeStyle = "rgba(219,234,226,0.22)";
  context.lineWidth = 7;
  context.beginPath();
  context.bezierCurveTo(306, 455, 322, 657, 405, 795);
  context.stroke();

  return canvas;
}

function createSites(seed: string): Point[] {
  const random = randomFor(`${seed}:voronoi`);
  const sites: Point[] = [];
  const rows = [3, 4, 3, 2];
  rows.forEach((columns, row) => {
    for (let column = 0; column < columns; column += 1) {
      const xBase = 305 + (column + 0.5) * (590 / columns);
      const yBase = 390 + (row + 0.5) * 145;
      sites.push([xBase + (random() - 0.5) * 105, yBase + (random() - 0.5) * 88]);
    }
  });
  return sites;
}

function normalizedCell(cell: ArrayLike<Point> | null): Point[] {
  if (!cell) throw new Error("Voronoi cell could not be generated");
  const points = Array.from(cell, ([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100] as Point);
  if (points.length > 1) {
    const first = points[0];
    const last = points.at(-1);
    if (first && last && first[0] === last[0] && first[1] === last[1]) points.pop();
  }
  return points;
}

function bounds(points: Point[]): { x: number; y: number; w: number; h: number } {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const padding = 3;
  const x = Math.max(0, Math.floor(Math.min(...xs)) - padding);
  const y = Math.max(0, Math.floor(Math.min(...ys)) - padding);
  const right = Math.min(SIZE, Math.ceil(Math.max(...xs)) + padding);
  const bottom = Math.min(SIZE, Math.ceil(Math.max(...ys)) + padding);
  return { x, y, w: right - x, h: bottom - y };
}

function tracePolygon(context: SKRSContext2D, polygon: Point[], offsetX = 0, offsetY = 0): void {
  const first = polygon[0];
  if (!first) return;
  context.beginPath();
  context.moveTo(first[0] - offsetX, first[1] - offsetY);
  polygon.slice(1).forEach(([x, y]) => context.lineTo(x - offsetX, y - offsetY));
  context.closePath();
}

function makeShard(vessel: Canvas, polygon: Point[], bbox: PolygonRecord["bbox"]): Canvas {
  const shard = createCanvas(bbox.w, bbox.h);
  const context = shard.getContext("2d");
  tracePolygon(context, polygon, bbox.x, bbox.y);
  context.clip();
  context.drawImage(vessel, -bbox.x, -bbox.y);
  return shard;
}

async function generate(seed: string): Promise<void> {
  await rm(OUTPUT, { recursive: true, force: true });
  await mkdir(join(OUTPUT, "shards"), { recursive: true });

  const vessel = drawVessel(seed);
  await writeFile(join(OUTPUT, "vessel.png"), vessel.toBuffer("image/png"));

  const sites = createSites(seed);
  const voronoi = Delaunay.from(sites).voronoi([190, 300, 1010, 1010]);
  const records: PolygonRecord[] = [];

  for (let index = 0; index < SHARD_COUNT; index += 1) {
    const polygon = normalizedCell(voronoi.cellPolygon(index) as unknown as ArrayLike<Point> | null);
    const bbox = bounds(polygon);
    const slug = `shard-${String(index + 1).padStart(2, "0")}`;
    const file = `shards/${slug}.png`;
    const shard = makeShard(vessel, polygon, bbox);
    await writeFile(join(OUTPUT, file), shard.toBuffer("image/png"));
    records.push({ id: index + 1, slug, polygon, bbox, file: `art/out/${file}` });
  }

  const foreignVessel = drawVessel("impostor");
  const foreignSites = createSites("impostor");
  const foreignVoronoi = Delaunay.from(foreignSites).voronoi([190, 300, 1010, 1010]);
  const foreignPolygon = normalizedCell(foreignVoronoi.cellPolygon(6) as unknown as ArrayLike<Point> | null);
  const foreignBbox = bounds(foreignPolygon);
  const foreignShard = makeShard(foreignVessel, foreignPolygon, foreignBbox);
  await writeFile(join(OUTPUT, "foreign-shard.png"), foreignShard.toBuffer("image/png"));

  const manifest = {
    seed,
    canvas: { width: SIZE, height: SIZE },
    fragments: records,
  };
  await writeFile(join(OUTPUT, "polygons.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
}

const seed = process.env.SEED?.trim() || DEFAULT_SEED;
await generate(seed);
console.log(`Generated deterministic vessel and ${SHARD_COUNT} shards with seed \"${seed}\".`);
