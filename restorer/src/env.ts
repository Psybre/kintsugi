// Loads the repo-root .env whatever the cwd (pnpm --filter runs inside restorer/). Import this first.
import { config } from "dotenv";
import { resolve } from "node:path";
import { repoRoot } from "@kintsugi/shared/node";

config({ path: resolve(repoRoot(), ".env"), quiet: true } as any);
