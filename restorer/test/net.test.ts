import { afterEach, describe, expect, it } from "vitest";
import { aggregatorUrl, arcNetwork, assertArcAllowed, morseEnv, morseGlobalArgs, storageNetwork, walrusGlobalArgs } from "../src/net";

const saved = { ...process.env };
afterEach(() => {
  process.env = { ...saved };
});
const set = (e: Record<string, string | undefined>) => {
  for (const [k, v] of Object.entries(e)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
};

describe("network split", () => {
  it("defaults both layers to KINTSUGI_NETWORK, then testnet", () => {
    set({ STORAGE_NETWORK: undefined, ARC_NETWORK: undefined, KINTSUGI_NETWORK: undefined });
    expect([storageNetwork(), arcNetwork()]).toEqual(["testnet", "testnet"]);
    set({ KINTSUGI_NETWORK: "mainnet" });
    expect([storageNetwork(), arcNetwork()]).toEqual(["mainnet", "mainnet"]);
  });
  it("mainnet storage with testnet arc", () => {
    set({ STORAGE_NETWORK: "mainnet", ARC_NETWORK: "testnet", KINTSUGI_NETWORK: "testnet" });
    expect(storageNetwork()).toBe("mainnet");
    expect(arcNetwork()).toBe("testnet");
    expect(() => assertArcAllowed()).not.toThrow();
  });
  it("refuses arc mainnet without the explicit approval flag", () => {
    set({ ARC_NETWORK: "mainnet", ARC_MAINNET_APPROVED: undefined });
    expect(() => assertArcAllowed()).toThrow(/not approved/);
    set({ ARC_MAINNET_APPROVED: "yes" });
    expect(() => assertArcAllowed()).not.toThrow();
  });
  it("ignores the testnet aggregator from .env when storage is mainnet", () => {
    set({ STORAGE_NETWORK: "mainnet", WALRUS_AGGREGATOR_URL: "https://aggregator.walrus-testnet.walrus.space", WALRUS_AGGREGATOR_URL_MAINNET: undefined });
    expect(aggregatorUrl()).toContain("walrus-mainnet");
    set({ STORAGE_NETWORK: "testnet" });
    expect(aggregatorUrl()).toContain("walrus-testnet");
  });
  it("gives morse a clean env: stale MORSE_* dropped, key kept, network forced", () => {
    set({ STORAGE_NETWORK: "mainnet", MORSE_NETWORK: "testnet", MORSE_PUBLICATION: "", MORSE_COLLECTION: "old", MORSE_PRIVATE_KEY: "k", MORSE_PUBLICATION_MAINNET: undefined });
    const e = morseEnv();
    expect(e.MORSE_NETWORK).toBe("mainnet");
    expect(e.MORSE_PROFILE).toBe("mainnet");
    expect(e.MORSE_PRIVATE_KEY).toBe("k");
    expect("MORSE_PUBLICATION" in e).toBe(false);
    expect("MORSE_COLLECTION" in e).toBe(false);
    expect(morseGlobalArgs()).toEqual(["--json", "--profile", "mainnet", "--network", "mainnet"]);
  });
  it("walrus gets the storage context", () => {
    set({ STORAGE_NETWORK: "mainnet", WALRUS_CONFIG: undefined });
    expect(walrusGlobalArgs()).toEqual(["--context", "mainnet"]);
  });
});
