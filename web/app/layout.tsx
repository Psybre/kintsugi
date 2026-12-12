import type { Metadata } from "next";
import type { ReactNode } from "react";

import { Providers } from "@/components/providers";
import { SiteHeader } from "@/components/site-header";

import "./globals.css";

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
    <html lang="en">
      <body>
        <Providers>
          <SiteHeader />
          {children}
        </Providers>
      </body>
    </html>
  );
}
