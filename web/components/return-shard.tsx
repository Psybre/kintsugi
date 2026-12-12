"use client";

import type { RestoreResponse, RestoreStep } from "@kintsugi/shared";
import { useState } from "react";
import { useAccount, useSignMessage } from "wagmi";

const pipeline: { key: RestoreStep; label: string }[] = [
  { key: "computeBlobId", label: "Computing blob ID" },
  { key: "blobIdMatch", label: "Same blob ID" },
  { key: "morseRevision", label: "Morse revision" },
  { key: "certified", label: "Certified" },
  { key: "arcRelease", label: "Arc payout" },
];

export function ReturnShard({ fragmentId, broken }: { fragmentId: number; broken: boolean }) {
  const [file, setFile] = useState<File>();
  const [activeStep, setActiveStep] = useState<RestoreStep>();
  const [completed, setCompleted] = useState<RestoreStep[]>([]);
  const [error, setError] = useState<string>();
  const [rejected, setRejected] = useState(false);
  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const restorerUrl = process.env.NEXT_PUBLIC_RESTORER_URL ?? "http://localhost:8787";

  if (!broken) return null;

  async function restore() {
    if (!file || !address) return;
    setError(undefined);
    setRejected(false);
    setCompleted([]);
    try {
      setActiveStep("computeBlobId");
      const nonceResponse = await fetch(`${restorerUrl.replace(/\/$/, "")}/nonce`, { cache: "no-store" });
      if (!nonceResponse.ok) throw new Error("The verifier could not issue a rescue nonce.");
      const { nonce } = (await nonceResponse.json()) as { nonce: string };
      const message = `Kintsugi rescue: fragment ${fragmentId}, nonce ${nonce}`;
      const signature = await signMessageAsync({ message });
      const body = new FormData();
      body.set("fragmentId", String(fragmentId));
      body.set("file", file);
      body.set("rescuer", address);
      body.set("signature", signature);
      body.set("nonce", nonce);

      const response = await fetch(`${restorerUrl.replace(/\/$/, "")}/restore`, { method: "POST", body });
      const result = (await response.json()) as RestoreResponse;
      if (!result.ok) {
        setCompleted(result.completed ?? []);
        if (result.code === "FOREIGN_SHARD") {
          setRejected(true);
          throw new Error("This shard belongs to another vessel");
        }
        throw new Error(result.message);
      }
      setCompleted(result.steps);
      setActiveStep(undefined);
    } catch (reason) {
      setActiveStep(undefined);
      setError(reason instanceof Error ? reason.message : "The shard could not be returned.");
    }
  }

  return (
    <section className={`mt-8 border-t border-parchment/10 pt-6 ${rejected ? "animate-[reject_300ms_ease-in-out_2]" : ""}`}>
      <p className="text-xs uppercase tracking-[0.18em] text-gold">Return shard</p>
      <p className="mt-2 text-sm leading-6 text-parchment/50">Sign as the rescuer, then return the exact bytes you kept.</p>
      <label className="mt-4 block cursor-pointer border border-dashed border-parchment/20 p-4 text-center text-xs text-parchment/55 transition hover:border-gold/45 hover:text-gold">
        {file ? file.name : "Choose shard PNG"}
        <input accept="image/png" className="sr-only" onChange={(event) => setFile(event.target.files?.[0])} type="file" />
      </label>
      <ol className="my-5 space-y-2">
        {pipeline.map((step) => {
          const done = completed.includes(step.key);
          const active = activeStep === step.key;
          return (
            <li className={`flex items-center gap-3 text-xs ${done ? "text-emerald-200" : active ? "text-gold" : "text-parchment/30"}`} key={step.key}>
              <span className="w-4 text-center">{done ? "✓" : active ? "◌" : "·"}</span>{step.label}
            </li>
          );
        })}
      </ol>
      <button
        className="w-full border border-gold/45 px-4 py-3 text-xs uppercase tracking-[0.2em] text-gold transition hover:bg-gold hover:text-lacquer disabled:cursor-not-allowed disabled:opacity-35"
        disabled={!isConnected || !file || Boolean(activeStep)}
        onClick={() => void restore()}
        type="button"
      >
        {!isConnected ? "Connect wallet to return" : activeStep ? "Restoring…" : "Sign and return shard"}
      </button>
      {error ? <p className={`mt-4 text-sm ${rejected ? "text-red-300" : "text-amber-200"}`}>{error}</p> : null}
      <p className="mt-4 text-[0.68rem] leading-5 text-parchment/35">Restoration runs from the local verifier. The public artwork remains independently verifiable.</p>
    </section>
  );
}
