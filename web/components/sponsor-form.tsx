"use client";

import { arcTestnet, kintsugiRescueAbi } from "@kintsugi/shared";
import { useMemo, useState } from "react";
import { formatUnits, parseAbi, parseUnits, type Address, type Hash } from "viem";
import { useAccount, useBalance, useChainId, usePublicClient, useReadContract, useSwitchChain, useWalletClient } from "wagmi";

import { deployment } from "@/lib/deployment";

const erc20Abi = parseAbi(["function approve(address spender, uint256 amount) returns (bool)"]);

const rescueAddress = deployment.rescue as Address;
const usdcAddress = deployment.usdc as Address;
const GAS_RESERVE = parseUnits("0.02", 18);

export function SponsorForm({ fragmentId, onFunded }: { fragmentId: number; onFunded?: () => void }) {
  const [amount, setAmount] = useState("1.00");
  const [phase, setPhase] = useState<"idle" | "approving" | "funding" | "done" | "error">("idle");
  const [txHash, setTxHash] = useState<Hash>();
  const [message, setMessage] = useState<string>();
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { switchChainAsync } = useSwitchChain();
  const { data: wallet } = useWalletClient();
  const publicClient = usePublicClient({ chainId: arcTestnet.id });
  const { data: walletBalance } = useBalance({ address, chainId: arcTestnet.id, query: { enabled: Boolean(address) } });
  const pool = useReadContract({
    address: rescueAddress,
    abi: kintsugiRescueAbi,
    functionName: "pool",
    args: [BigInt(fragmentId)],
    chainId: arcTestnet.id,
  });
  const patrons = useReadContract({
    address: rescueAddress,
    abi: kintsugiRescueAbi,
    functionName: "patronCount",
    args: [BigInt(fragmentId)],
    chainId: arcTestnet.id,
  });
  const onArc = chainId === arcTestnet.id;
  const parsedAmount = useMemo(() => {
    try { return parseUnits(amount || "0", 18); } catch { return 0n; }
  }, [amount]);
  const lowGasBalance = Boolean(walletBalance && walletBalance.value < parsedAmount + GAS_RESERVE);

  async function sponsor() {
    if (!wallet || !publicClient || !address || !rescueAddress || !usdcAddress) return;
    try {
      setMessage(undefined);
      const units = parseUnits(amount, 6);
      if (units <= 0n) throw new Error("Enter an amount greater than zero.");
      setPhase("approving");
      const approval = await wallet.writeContract({
        account: address,
        chain: arcTestnet,
        address: usdcAddress,
        abi: erc20Abi,
        functionName: "approve",
        args: [rescueAddress, units],
      });
      await publicClient.waitForTransactionReceipt({ hash: approval });

      setPhase("funding");
      const funding = await wallet.writeContract({
        account: address,
        chain: arcTestnet,
        address: rescueAddress,
        abi: kintsugiRescueAbi,
        functionName: "fund",
        args: [BigInt(fragmentId), units],
      });
      await publicClient.waitForTransactionReceipt({ hash: funding });
      await Promise.all([pool.refetch(), patrons.refetch()]);
      setTxHash(funding);
      setPhase("done");
      onFunded?.();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The pledge could not be completed.");
      setPhase("error");
    }
  }

  return (
    <section className="border-t border-parchment/10 pt-6">
      <label className="text-xs uppercase tracking-[0.18em] text-parchment/50" htmlFor="sponsor-amount">Rescue pledge</label>
      <div className="mt-3 flex border border-parchment/15 bg-black/20 focus-within:border-gold/50">
        <input
          className="min-w-0 flex-1 bg-transparent px-4 py-3 font-mono text-parchment outline-none"
          id="sponsor-amount"
          inputMode="decimal"
          onChange={(event) => setAmount(event.target.value)}
          value={amount}
        />
        <span className="self-center pr-4 text-xs tracking-wider text-gold">USDC</span>
      </div>
      {!isConnected ? <p className="mt-3 text-xs text-parchment/45">Connect a wallet to sponsor this shard.</p> : null}
      {isConnected && !onArc ? (
        <button
          className="mt-4 w-full border border-gold/45 px-4 py-3 text-xs uppercase tracking-[0.2em] text-gold transition hover:bg-gold hover:text-lacquer"
          onClick={() => void switchChainAsync({ chainId: arcTestnet.id })}
          type="button"
        >
          Switch to Arc testnet
        </button>
      ) : (
        <button
          className="mt-4 w-full bg-gold px-4 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-lacquer transition hover:bg-[#e3c75f] disabled:cursor-not-allowed disabled:opacity-40"
          disabled={!isConnected || lowGasBalance || phase === "approving" || phase === "funding"}
          onClick={() => void sponsor()}
          type="button"
        >
          {phase === "approving" ? "Approving USDC…" : phase === "funding" ? "Confirming pledge…" : "Sponsor shard"}
        </button>
      )}
      <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
        <div className="border border-parchment/10 p-3"><span className="block text-parchment/35">Pool</span><strong className="mt-1 block font-mono text-parchment">{pool.data === undefined ? "—" : `${formatUnits(pool.data, 6)} USDC`}</strong></div>
        <div className="border border-parchment/10 p-3"><span className="block text-parchment/35">Patrons</span><strong className="mt-1 block font-mono text-parchment">{patrons.data === undefined ? "—" : patrons.data.toString()}</strong></div>
      </div>
      {lowGasBalance ? (
        <p className="mt-3 text-xs leading-5 text-amber-200/80">Arc uses the same USDC balance for the pledge and gas. Keep at least 0.02 USDC beyond the pledge amount.</p>
      ) : null}
      {phase === "done" && txHash ? (
        <p className="mt-3 text-xs text-emerald-200">
          Pledge confirmed. <a className="underline" href={`${arcTestnet.blockExplorers.default.url}/tx/${txHash}`} rel="noreferrer" target="_blank">View on Arcscan</a>
        </p>
      ) : null}
      {phase === "error" ? <p className="mt-3 break-words text-xs text-red-200">{message}</p> : null}
    </section>
  );
}
