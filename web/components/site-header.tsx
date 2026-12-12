import { ConnectButton } from "@rainbow-me/rainbowkit";
import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="mx-auto flex w-full max-w-7xl items-center justify-between gap-6 px-5 py-6 lg:px-10">
      <Link href="/" className="font-serif text-2xl tracking-[0.18em] text-parchment">
        KINTSUGI
      </Link>
      <nav className="hidden items-center gap-7 text-xs uppercase tracking-[0.18em] text-parchment/60 md:flex">
        <Link className="transition hover:text-gold" href="/">Artwork</Link>
        <Link className="transition hover:text-gold" href="/history">History</Link>
      </nav>
      <ConnectButton accountStatus="address" chainStatus="icon" showBalance={false} />
    </header>
  );
}
