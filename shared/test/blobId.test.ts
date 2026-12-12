import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  blobIdFromU256,
  blobIdToBytes32,
  blobIdToU256,
  bytes32ToBlobId,
  suiObjectIdToBytes32,
} from "../src/blobId";
import { formatUsdc, parseUsdc } from "../src/networks";

// Synthetic fixture (NOT a real Walrus pair): 32 bytes 0x00..0x1f.
const bytes = Uint8Array.from({ length: 32 }, (_, i) => i);
const fixtureB64 = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fixtureHex = "0x" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

describe("blob id codec (synthetic)", () => {
  it("base64url <-> bytes32 roundtrip", () => {
    expect(blobIdToBytes32(fixtureB64)).toBe(fixtureHex);
    expect(bytes32ToBlobId(fixtureHex)).toBe(fixtureB64);
  });
  it("u256 little-endian roundtrip", () => {
    const n = blobIdToU256(fixtureB64);
    expect(n & 0xffn).toBe(0n); // first byte is least significant
    expect((n >> 8n) & 0xffn).toBe(1n);
    expect(blobIdFromU256(n.toString())).toBe(fixtureB64);
  });
  it("rejects malformed input", () => {
    expect(() => blobIdToBytes32("short")).toThrow();
    expect(() => bytes32ToBlobId("0x12")).toThrow();
    expect(() => blobIdFromU256(-1n)).toThrow();
  });
  it("pads sui object ids", () => {
    expect(suiObjectIdToBytes32("0xAB")).toBe("0x" + "0".repeat(62) + "ab");
  });
});

describe("usdc formatting", () => {
  it("formats and parses", () => {
    expect(formatUsdc(2_500_000n)).toBe("2.5");
    expect(formatUsdc(3_000_000n)).toBe("3");
    expect(parseUsdc("1.25")).toBe(1_250_000n);
    expect(() => parseUsdc("1.1234567")).toThrow();
  });
});

// Real pairs from Walrus testnet (T-ENDIAN resolved: the u256 is little-endian).
describe("blob id codec (real pairs, locked byte order)", () => {
  const { pairs } = JSON.parse(readFileSync(resolve(__dirname, "fixtures/real-pairs.json"), "utf8"));
  for (const p of pairs as { u256: string; blobId: string }[]) {
    it(`u256 ${p.u256.slice(0, 8)}… <-> ${p.blobId}`, () => {
      expect(blobIdFromU256(p.u256)).toBe(p.blobId);
      expect(blobIdToU256(p.blobId).toString()).toBe(p.u256);
      expect(bytes32ToBlobId(blobIdToBytes32(p.blobId))).toBe(p.blobId);
    });
  }
});

// Real pair written by Cursor in task C4 (T-ENDIAN): { blobId, u256, objectId }.
const samplePath = resolve(__dirname, "../../config/blobid-sample.json");
describe.skipIf(!existsSync(samplePath))("blob id codec (real pair, T-ENDIAN)", () => {
  it("u256 from Sui matches the base64url blob id", () => {
    const s = JSON.parse(readFileSync(samplePath, "utf8"));
    expect(blobIdFromU256(s.u256)).toBe(s.blobId);
    expect(blobIdToU256(s.blobId).toString()).toBe(String(s.u256));
  });
});
