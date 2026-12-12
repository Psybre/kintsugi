import type { NextConfig } from "next";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const realManifest = resolve(process.cwd(), "../config/fragments.testnet.json");
const mockManifest = resolve(process.cwd(), "lib/mock-fragments.ts");

const nextConfig: NextConfig = {
  transpilePackages: ["@kintsugi/shared"],
  webpack(config) {
    config.resolve.alias["@kintsugi/fragment-source"] = existsSync(realManifest) ? realManifest : mockManifest;
    return config;
  },
};

export default nextConfig;
