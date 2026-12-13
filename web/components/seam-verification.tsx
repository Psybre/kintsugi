"use client";

import { SUI_GRAPHQL, morseReaderFor, suiMorseReader, verifyFragment, type VerificationReport } from "@kintsugi/shared";
import { useEffect, useState } from "react";

import { VerificationPanel } from "@/components/verification-panel";
import { publicStateContext } from "@/lib/live-state";
import { manifest, usingMockManifest } from "@/lib/manifest-data";
import { mockVerificationReport } from "@/lib/mock-verification";

export function SeamVerification({ fragmentId }: { fragmentId: number }) {
  const [report, setReport] = useState<VerificationReport | undefined>(() =>
    usingMockManifest ? mockVerificationReport(fragmentId) : undefined,
  );
  const [loading, setLoading] = useState(!usingMockManifest);
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (usingMockManifest) {
      setReport(mockVerificationReport(fragmentId));
      setLoading(false);
      return;
    }
    const fragment = manifest.fragments.find(({ id }) => id === fragmentId);
    if (!fragment) {
      setError("Fragment is not present in the public manifest.");
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    // A configured restorer proxy is used when this page can reach it. Otherwise Morse is read from Sui.
    const proxyUrl = process.env.NEXT_PUBLIC_RESTORER_URL;
    setLoading(true);
    setError(undefined);
    setReport(undefined);
    void verifyFragment({
      ...publicStateContext,
      fragment,
      morse: morseReaderFor(proxyUrl, window.location.hostname)
        ?? suiMorseReader({ graphqlUrl: SUI_GRAPHQL[manifest.network], publicationId: manifest.publicationId }),
      morsePublicationId: manifest.publicationId,
      signal: controller.signal,
    }).then((result) => {
      if (!controller.signal.aborted) setReport(result);
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Verification could not be loaded.");
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [fragmentId]);

  return (
    <div>
      {loading ? <p className="mb-4 text-sm text-gold">Reading public proofs from Walrus, Sui and Arc…</p> : null}
      {usingMockManifest ? <p className="mb-4 text-xs text-parchment/65">Preview data · switches automatically after the testnet seed.</p> : null}
      {error ? <p className="mb-4 border-l border-parchment/20 pl-3 text-sm text-parchment/75">{error}</p> : null}
      {report?.fragmentId === fragmentId ? <VerificationPanel report={report} /> : null}
      {!usingMockManifest && report ? (
        <p className="mt-8 border-t border-parchment/10 pt-4 text-xs leading-6 text-parchment/50">
          Walrus, Arc and Morse are read in the browser. Morse revisions come from the publication on Sui.
          A local verifier proxy is used instead when this page can reach it.
        </p>
      ) : null}
    </div>
  );
}
