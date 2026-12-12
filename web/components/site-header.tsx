import { ConnectButton } from "@rainbow-me/rainbowkit";
import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="room-header grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 py-4 sm:grid-cols-[1fr_auto_1fr] sm:gap-x-6">
      <Link href="/" className="font-serif text-lg tracking-[0.14em] text-parchment sm:text-xl">
        KINTSUGI
      </Link>
      <nav aria-label="Gallery" className="room-label order-last col-span-2 flex gap-5 py-1 sm:order-none sm:col-span-1">
        <Link className="hover:text-gold" href="/">Artwork</Link>
        <Link className="hover:text-gold" href="/history">History</Link>
      </nav>
      <div className="wallet-label justify-self-end">
        <ConnectButton accountStatus="address" chainStatus="icon" showBalance={false} />
      </div>
    </header>
  );
}
