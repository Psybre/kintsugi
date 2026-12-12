import "./env";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import cors from "cors";
import express from "express";
import multer from "multer";
import { loadDeployment, loadManifest } from "@kintsugi/shared/node";
import type { Hex, RestoreError } from "@kintsugi/shared";
import * as walrus from "./walrus";
import * as morse from "./morse";
import { realDeps } from "./deps";
import { restore, RestoreFailure } from "./verify";
import { checkRescuerSignature } from "./sig";
import { fragmentState } from "./state";

import { arcNetwork, storageNetwork } from "./net";

const storageNet = storageNetwork();
const arcNet = arcNetwork();
const PORT = Number(process.env.RESTORER_PORT ?? 8787);
const MAX_BYTES = 5 * 1024 * 1024;
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const origins = [/^http:\/\/localhost:\d+$/, /^http:\/\/127\.0\.0\.1:\d+$/, ...(process.env.CORS_ORIGINS ?? "").split(",").filter(Boolean)];
const app = express();
app.use(cors({ origin: origins }));
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_BYTES, files: 1 } });

const err = (res: express.Response, status: number, code: RestoreError["code"], message: string) =>
  res.status(status).json({ ok: false, code, message } satisfies RestoreError);
const manifest = () => loadManifest(storageNet);
const inFlight = new Set<number>(); // one restore per fragment at a time

app.get("/health", async (_req, res) => {
  const d = (() => { try { return loadDeployment(arcNet); } catch { return undefined; } })();
  const [w, m] = await Promise.all([walrus.walrusVersion().catch(() => "unavailable"), morse.morseVersion().catch(() => "unavailable")]);
  res.json({ ok: true, network: { storage: storageNet, arc: arcNet }, walrus: w, morse: m, rescue: d?.rescue, verifier: d?.verifier });
});

app.get("/epoch", async (_req, res) => {
  try { res.json({ epoch: await walrus.currentEpoch() }); } catch (e: any) { err(res, 502, "INTERNAL", e.message); }
});

// Read-only Morse proxy for the browser verifier (the Morse SDK is too heavy/pinned for the browser).
app.get("/morse/entry/:id", async (req, res) => {
  const f = manifest().fragments.find((x) => String(x.entryId) === req.params.id);
  if (!f) return err(res, 404, "BAD_REQUEST", "unknown entry");
  try {
    const e = await morse.entryGet(f.entryId);
    res.json({ revisions: e.revisions.map((r) => ({ index: r.index, blobObjectId: r.blobObjectId, author: r.author })) });
  } catch (e: any) { err(res, 502, "MORSE_FAILED", e.message); }
});

app.get("/nonce", (_req, res) => res.json({ nonce: randomBytes(12).toString("base64url") }));

let stateCache: { at: number; body: unknown } | undefined;
app.get("/state", async (_req, res) => {
  try {
    if (stateCache && Date.now() - stateCache.at < 5_000) return res.json(stateCache.body);
    const epoch = await walrus.currentEpoch().catch(() => undefined);
    const fragments = await Promise.all(manifest().fragments.map((f) => fragmentState(f, epoch)));
    stateCache = { at: Date.now(), body: { epoch, fragments } };
    res.json(stateCache.body);
  } catch (e: any) { err(res, 500, "INTERNAL", e.message); }
});

app.post("/restore", upload.single("file"), async (req, res) => {
  const id = Number(req.body?.fragmentId);
  const rescuer = String(req.body?.rescuer ?? "") as Hex;
  const signature = String(req.body?.signature ?? "") as Hex;
  const nonce = String(req.body?.nonce ?? "");
  if (!Number.isInteger(id) || !/^0x[0-9a-fA-F]{40}$/.test(rescuer) || !req.file) return err(res, 400, "BAD_REQUEST", "fragmentId, rescuer and file are required");
  const fragment = manifest().fragments.find((f) => f.id === id);
  if (!fragment) return err(res, 404, "BAD_REQUEST", "unknown fragment");
  if (!req.file.buffer.subarray(0, 8).equals(PNG_MAGIC)) return err(res, 400, "BAD_REQUEST", "file is not a PNG");
  const sig = await checkRescuerSignature({ fragmentId: id, rescuer, nonce, signature });
  if (!sig.ok) return err(res, 401, "BAD_SIGNATURE", sig.reason);
  if (inFlight.has(id)) return err(res, 409, "BAD_REQUEST", "a restore for this fragment is already running");
  inFlight.add(id);
  const dir = await mkdtemp(join(tmpdir(), "kintsugi-"));
  try {
    const file = join(dir, "shard.png");
    await writeFile(file, req.file.buffer);
    res.json(await restore(realDeps, { fragment, file, rescuer, network: arcNet }));
  } catch (e: any) {
    if (e instanceof RestoreFailure) return res.status(e.httpStatus).json(e.body);
    console.error("restore failed:", e.message);
    err(res, 500, "INTERNAL", "internal error");
  } finally {
    inFlight.delete(id);
    await rm(dir, { recursive: true, force: true });
  }
});

app.post("/break/:id", async (req, res) => {
  const token = process.env.DEMO_ADMIN_TOKEN;
  const given = String(req.header("x-admin-token") ?? "");
  const ok = !!token && token.length >= 16 && given.length === token.length && timingSafeEqual(Buffer.from(given), Buffer.from(token));
  if (!ok) return err(res, 401, "UNAUTHORIZED", "admin token required");
  const f = manifest().fragments.find((x) => x.id === Number(req.params.id));
  if (!f) return err(res, 404, "BAD_REQUEST", "unknown fragment");
  if (f.mortal) return err(res, 403, "BAD_REQUEST", "mortal shards must die naturally");
  try {
    const entry = await morse.entryGet(f.entryId);
    const obj = entry.revisions[entry.revisions.length - 1]?.blobObjectId;
    if (!obj) return err(res, 404, "BAD_REQUEST", "entry has no blob object");
    await walrus.deleteBlob(obj);
    res.json({ ok: true, fragmentId: f.id, deletedObjectId: obj });
  } catch (e: any) { err(res, 502, "INTERNAL", e.message); }
});

app.use((e: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (e?.code === "LIMIT_FILE_SIZE") return err(res, 413, "BAD_REQUEST", "file larger than 5 MB");
  console.error("unhandled:", e?.message);
  err(res, 500, "INTERNAL", "internal error");
});

app.listen(PORT, () => console.log(`kintsugi restorer on :${PORT} (storage ${storageNet}, arc ${arcNet})`));
