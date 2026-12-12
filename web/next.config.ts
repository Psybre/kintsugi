import type { NextConfig } from "next";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const liveManifest = ["testnet", "mainnet"].flatMap((network) => [
  resolve(process.cwd(), `../config/fragments.${network}.json`),
  resolve(process.cwd(), `config/fragments.${network}.json`),
]).find((path) => existsSync(path));

const nextConfig: NextConfig = {
  transpilePackages: ["@kintsugi/shared"],
  env: {
    NEXT_PUBLIC_FRAGMENT_MANIFEST: liveManifest ? readFileSync(liveManifest, "utf8") : "",
  },
};

export default nextConfig;
