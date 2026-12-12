// Node-only: reads config/*.json from the repo root. The web app should import the JSON
// directly and use parseManifest/parseDeployment from ./manifest instead.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseDeployment, parseManifest, type Deployment, type Manifest } from "./manifest";
import type { KintsugiNetwork } from "./networks";

export function repoRoot(): string {
  return process.env.KINTSUGI_ROOT ?? resolve(dirname(fileURLToPath(import.meta.url)), "../..");
}

const readJson = (p: string) => JSON.parse(readFileSync(p, "utf8"));

export function loadManifest(net: KintsugiNetwork = "testnet", root = repoRoot()): Manifest {
  return parseManifest(readJson(resolve(root, `config/fragments.${net}.json`)));
}

export function loadDeployment(net: KintsugiNetwork = "testnet", root = repoRoot()): Deployment {
  return parseDeployment(readJson(resolve(root, `config/deployments.${net}.json`)));
}
