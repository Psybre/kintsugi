import type { ReactNode } from "react";

export function PageShell({ eyebrow, title, children }: { eyebrow: string; title: string; children: ReactNode }) {
  return (
    <main className="room-page">
      <p className="room-label">{eyebrow}</p>
      <h1 className="room-title">{title}</h1>
      <div className="room-content">{children}</div>
    </main>
  );
}
