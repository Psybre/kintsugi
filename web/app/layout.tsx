import type { Metadata } from "next";
import type { ReactNode } from "react";

import { IBM_Plex_Mono, Instrument_Sans, Newsreader, Shippori_Mincho } from "next/font/google";

import { Providers } from "@/components/providers";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

import "./globals.css";
import "./landing.css";

// Open-licensed (OFL) faces, self-hosted at build time by next/font.
const display = Newsreader({ subsets: ["latin"], axes: ["opsz"], style: ["normal", "italic"], variable: "--font-display", display: "swap" });
const sans = Instrument_Sans({ subsets: ["latin"], axes: ["wdth"], variable: "--font-sans", display: "swap" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-mono", display: "swap" });
// Only the few kanji on the page are fetched (unicode-range chunks), so it is not preloaded.
const mincho = Shippori_Mincho({ weight: ["500"], variable: "--font-mincho", display: "swap", preload: false });

export const metadata: Metadata = {
  title: { default: "Kintsugi", template: "%s · Kintsugi" },
  description: "A mortal artwork on Walrus, repaired by memory and rewarded on Arc.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  openGraph: {
    title: "Kintsugi · Walrus forgets. People remember.",
    description: "Twelve mortal shards on Walrus. Rescue rewards on Arc. An immutable repair history on Morse.",
    type: "website",
  },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html className={`${display.variable} ${sans.variable} ${mono.variable} ${mincho.variable}`} lang="en">
      <body>
        <Providers>
          <SiteHeader />
          {children}
          <SiteFooter />
        </Providers>
      </body>
    </html>
  );
}
