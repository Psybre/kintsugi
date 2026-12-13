import type { ReactNode } from "react";

export function PageShell({ eyebrow, title, lede, children }: { eyebrow: string; title: string; lede?: string; children: ReactNode }) {
  return (
    <main className="room-page">
      <p className="room-label room-eyebrow">{eyebrow}</p>
      <h1 className="room-title">{title}</h1>
      {lede ? <p className="room-lede">{lede}</p> : null}
      <div className="room-content">{children}</div>
    </main>
  );
}
