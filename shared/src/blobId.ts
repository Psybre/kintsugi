/**
 * Walrus blob ID codec.
 *
 * A Walrus blob ID is 32 bytes, displayed as URL-safe base64 without padding.
 * On Sui the Blob object stores it as a u256 (decimal). The bytes32 we put in the
 * contract is the RAW 32 bytes of the base64 form (hex of base64url-decoded bytes).
 *
 * Byte order (T-ENDIAN, verified): the Sui u256 -> bytes is LITTLE-endian. Confirmed on 2026-12-12
 * with real testnet blobs: the little-endian base64url form is served by the aggregator (200),
 * the big-endian form is 404. See test/fixtures/real-pairs.json.
 */

export type Hex = `0x${string}`;

const B64URL = /^[A-Za-z0-9_-]{43}$/;

export function blobIdToBytes(blobId: string): Uint8Array {
  if (!B64URL.test(blobId)) throw new Error(`invalid blob id (expected 43 url-safe base64 chars): ${blobId}`);
  const b64 = blobId.replace(/-/g, "+").replace(/_/g, "/") + "=";
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  if (bytes.length !== 32) throw new Error(`blob id decodes to ${bytes.length} bytes, expected 32`);
  return bytes;
}

export function bytesToBlobId(bytes: Uint8Array): string {
  if (bytes.length !== 32) throw new Error(`expected 32 bytes, got ${bytes.length}`);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function toHex(bytes: Uint8Array): Hex {
  return `0x${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

function fromHex(hex: string): Uint8Array {
  if (!/^0x[0-9a-fA-F]{64}$/.test(hex)) throw new Error(`invalid bytes32 hex: ${hex}`);
  return Uint8Array.from(hex.slice(2).match(/../g)!, (h) => parseInt(h, 16));
}

/** base64url blob ID -> bytes32 hex for the contract. */
export function blobIdToBytes32(blobId: string): Hex {
  return toHex(blobIdToBytes(blobId));
}

/** bytes32 hex from the contract -> base64url blob ID. */
export function bytes32ToBlobId(hex: string): string {
  return bytesToBlobId(fromHex(hex));
}

/** Sui Blob object `blob_id` (u256, decimal string or bigint) -> base64url blob ID (little-endian). */
export function blobIdFromU256(value: string | bigint): string {
  let n = BigInt(value);
  if (n < 0n || n >= 1n << 256n) throw new Error("u256 out of range");
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    bytes[i] = Number(n & 0xffn);
    n >>= 8n;
  }
  return bytesToBlobId(bytes);
}

/** base64url blob ID -> u256 (little-endian), the inverse of blobIdFromU256. */
export function blobIdToU256(blobId: string): bigint {
  const bytes = blobIdToBytes(blobId);
  let n = 0n;
  for (let i = 31; i >= 0; i--) n = (n << 8n) | BigInt(bytes[i]!);
  return n;
}

/** Sui object IDs are 32-byte hex already; normalise to lowercase 0x + 64 hex (bytes32). */
export function suiObjectIdToBytes32(objectId: string): Hex {
  const h = objectId.toLowerCase().replace(/^0x/, "").padStart(64, "0");
  if (!/^[0-9a-f]{64}$/.test(h)) throw new Error(`invalid sui object id: ${objectId}`);
  return `0x${h}`;
}
