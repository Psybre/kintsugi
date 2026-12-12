// Published-but-unpaid restorations, kept on disk so a restart still pays the rescuer who did the work.
// The chain is the source of truth for *whether* a revision is unpaid (verify.ts unpaidRevision);
// this file only remembers *who* it belongs to.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { repoRoot } from "@kintsugi/shared/node";
import type { PendingPayout, PendingStore } from "./verify";

export function filePendingStore(path = process.env.PENDING_ARC_FILE || resolve(repoRoot(), "restorer/.state/pending-arc.json")): PendingStore {
  const load = (): Record<string, PendingPayout> => {
    try {
      return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
    } catch {
      return {};
    }
  };
  const save = (m: Record<string, PendingPayout>) => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, JSON.stringify(m, null, 2));
  };
  return {
    get: (id) => load()[id],
    set: (id, p) => save({ ...load(), [id]: p }),
    delete: (id) => {
      const m = load();
      delete m[id];
      save(m);
    },
  };
}
