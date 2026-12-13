import type { Metadata } from "next";

import { Vessel } from "@/components/vessel";

export const metadata: Metadata = { title: "Gallery" };

export default function GalleryPage() {
  return (
    <main className="gallery-page">
      <Vessel />
    </main>
  );
}
