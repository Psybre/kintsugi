"use client";

import { ConnectButton } from "@rainbow-me/rainbowkit";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const links = [
  { href: "/", label: "Story" },
  { href: "/gallery", label: "Gallery" },
  { href: "/verify/7", label: "Verify" },
  { href: "/history", label: "History" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
      const max = document.documentElement.scrollHeight - window.innerHeight;
      document.documentElement.style.setProperty("--k-progress", max > 0 ? (window.scrollY / max).toFixed(4) : "0");
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <header className="k-header" data-scrolled={scrolled}>
      <div className="k-header-inner">
        <Link aria-label="Kintsugi home" className="k-brand" href="/">
          <Image alt="" aria-hidden="true" className="k-brand-mark" height={128} priority src="/brand/kintsugi-mark.png" width={141} />
          <span className="k-brand-word">Kintsugi</span>
        </Link>
        <nav aria-label="Main" className="k-nav">
          {links.map((link) => {
            const active = link.href === "/" ? pathname === "/" : pathname?.startsWith(link.href.replace(/\/7$/, ""));
            return (
              <Link aria-current={active ? "page" : undefined} className="k-nav-link" data-active={active} href={link.href} key={link.href}>
                {link.label}
              </Link>
            );
          })}
        </nav>
        <div className="k-wallet">
          <ConnectButton accountStatus="address" chainStatus="icon" label="Connect wallet" showBalance={false} />
        </div>
      </div>
      <span aria-hidden="true" className="k-header-rule" />
      <span aria-hidden="true" className="k-header-progress" />
    </header>
  );
}
