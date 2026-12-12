import type { Hex } from "./blobId";

export type FragmentStatus = "ALIVE" | "BROKEN" | "RESTORED";

export interface FragmentState {
  id: number;
  slug: string;
  status: FragmentStatus;
  mortal: boolean;
  originalBlobId: string;
  /** Sui epoch-based end epoch of the current Blob object, if known. */
  endEpoch?: number;
  currentEpoch?: number;
  aggregatorServes: boolean;
  /** USDC base units (6 decimals) as a decimal string. */
  pool: string;
  patrons: number;
  restorations: number;
}

export type RestoreErrorCode =
  | "BAD_REQUEST"
  | "BAD_SIGNATURE"
  | "NOT_BROKEN"
  | "FOREIGN_SHARD"
  | "MORSE_FAILED"
  | "NOT_CERTIFIED"
  | "READBACK_MISMATCH"
  | "ARC_FAILED"
  | "UNAUTHORIZED"
  | "INTERNAL";

export type RestoreStep =
  | "computeBlobId"
  | "blobIdMatch"
  | "morseRevision"
  | "certified"
  | "readback"
  | "arcRelease";

export interface RestoreResult {
  ok: true;
  fragmentId: number;
  blobId: string;
  blobIdHex: Hex;
  originalBlobId: string;
  sameBlobId: boolean;
  morse: {
    entryId: string | number;
    revisionIndex: number;
    author?: string;
  };
  sui: {
    previousObjectId: string;
    newObjectId: string;
    certifiedEpoch?: number;
    /** storage.end_epoch of the new Blob object, when it could be read. */
    endEpoch?: number;
  };
  readbackSha256: string;
  arc: {
    txHash: Hex;
    rescuer: Hex;
    /** USDC base units as decimal string */
    amount: string;
    explorerUrl?: string;
  };
  steps: RestoreStep[];
}

export interface RestoreError {
  ok: false;
  code: RestoreErrorCode;
  message: string;
  /** Steps completed before failing, so the UI can show partial progress. */
  completed?: RestoreStep[];
}

export type RestoreResponse = RestoreResult | RestoreError;

export interface VerificationCheck {
  label: string;
  /** True only when the check passed. An unavailable check is not ok. */
  ok: boolean;
  /**
   * "unavailable": the source could not be read (no Morse reader in production, RPC rate limit…).
   * Render it as "not available", not as a failure. Unavailable Morse checks do not affect allOk.
   */
  status?: "ok" | "fail" | "unavailable";
  detail?: string;
  href?: string;
}

export interface VerificationReport {
  fragmentId: number;
  walrus: VerificationCheck[];
  morse: VerificationCheck[];
  arc: VerificationCheck[];
  allOk: boolean;
}
