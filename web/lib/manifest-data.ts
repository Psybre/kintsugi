import { parseManifest } from "@kintsugi/shared";
import fragmentSource from "@kintsugi/fragment-source";

export const manifest = parseManifest(fragmentSource);
export const usingMockManifest = manifest.publicationId === "mock";
