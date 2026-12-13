"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

import { HeroVessel } from "@/components/landing/hero-vessel";
import { LivePill } from "@/components/landing/live-pill";
import { Reveal, useSpotlight } from "@/components/landing/reveal";
import { short, story } from "@/lib/story-facts";

/* ───────────────────────── Hero ───────────────────────── */

export function Hero() {
  return (
    <section className="k-hero" aria-labelledby="hero-title">
      <div className="k-hero-copy">
        <Reveal><LivePill id={story.shardId} /></Reveal>
        <Reveal delay={80}>
          <p className="k-eyebrow">A mortal artwork on Walrus · rescues paid on Arc</p>
        </Reveal>
        <Reveal delay={160}>
          <h1 className="k-h1" id="hero-title">
            Walrus forgets.
            <br />
            <span className="k-gold-text">People remember.</span>
          </h1>
        </Reveal>
        <Reveal delay={260}>
          <p className="k-lede">
            Kintsugi is a vessel broken into twelve shards and stored on decentralized storage, where every file has a
            death date. When a shard is lost, anyone who kept the exact bytes can bring it back, and the people who cared
            pay them in USDC. The repair is drawn in gold.
          </p>
        </Reveal>
        <Reveal delay={360} className="k-cta-row">
          <Link className="k-btn k-btn-gold" href="/gallery">
            <span>Enter the gallery</span>
          </Link>
          <a className="k-btn k-btn-ghost" href="#story">
            <span>Follow shard 07</span> <span aria-hidden="true">↓</span>
          </a>
        </Reveal>
      </div>
      <div className="k-hero-art">
        <HeroVessel liveId={story.shardId} />
        <p className="k-hero-caption">
          <span>Kintsugi #1</span> · 12 shards · generated, never painted
        </p>
      </div>
      <a aria-label="Scroll to the story" className="k-scroll-cue" href="#idea">
        <span />
      </a>
    </section>
  );
}

/* ───────────────────────── Idea ───────────────────────── */

const idea = [
  { left: "The vessel", right: "an image split into 12 shards, each stored as its own Walrus blob" },
  { left: "Breaking", right: "the shard's storage expires or is deleted: its bytes are really gone" },
  { left: "Keeping a piece", right: "having downloaded the shard while it was alive" },
  { left: "Gluing it back", right: "re-uploading the exact bytes: same content, same blob ID" },
  { left: "The gold", right: "USDC pledged by patrons on Arc, paid to the rescuer" },
  { left: "The scar", right: "the Morse revision history: original, then restored, forever" },
];

export function Idea() {
  return (
    <section className="k-section k-idea" id="idea" aria-labelledby="idea-title">
      <div className="k-idea-grid">
        <div>
          <Reveal><p className="k-eyebrow">金継ぎ · kintsugi</p></Reveal>
          <Reveal delay={80}>
            <h2 className="k-h2" id="idea-title">
              The Japanese art of repairing broken pottery with gold. <em>The crack is not hidden. It becomes the story.</em>
            </h2>
          </Reveal>
          <Reveal delay={160}>
            <p className="k-body">
              On Walrus, storage is a lease with a public end, and a file's ID is derived from its content. That makes
              something new possible: an artwork that can truly die, and a repair that nobody can fake.
            </p>
          </Reveal>
        </div>
        <ul className="k-idea-table">
          {idea.map((row, i) => (
            <Reveal as="li" delay={i * 70} key={row.left}>
              <span className="k-idea-left">{row.left}</span>
              <span className="k-idea-line" aria-hidden="true" />
              <span className="k-idea-right">{row.right}</span>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ───────────────────────── Three layers ───────────────────────── */

const layers: { name: string; role: string; title: string; body: string; without: string; icon: ReactNode }[] = [
  {
    name: "Walrus",
    role: "Memory",
    title: "Storage that can die",
    body: "Each shard is a blob with a public end epoch. Its blob ID is a fingerprint of the bytes, so the original can always be recognised.",
    without: "Without Walrus, nothing ever breaks.",
    icon: <IconWalrus />,
  },
  {
    name: "Morse",
    role: "History",
    title: "A scar that stays",
    body: "The shard lives in a Morse entry. A return is published as a new revision; revision 0 is never erased.",
    without: "Without Morse, the history is gone.",
    icon: <IconMorse />,
  },
  {
    name: "Arc",
    role: "Gold",
    title: "Paid to those who remembered",
    body: "Patrons pledge USDC to a shard. The contract releases the pool once, and only for the original blob ID.",
    without: "Without Arc, no one gets paid.",
    icon: <IconArc />,
  },
];

export function Layers() {
  return (
    <section className="k-section" id="layers" aria-labelledby="layers-title">
      <header className="k-section-head">
        <Reveal><p className="k-eyebrow">How it works</p></Reveal>
        <Reveal delay={80}><h2 className="k-h2" id="layers-title">Three networks. <em>One seam.</em></h2></Reveal>
      </header>
      <div className="k-layers">
        {layers.map((layer, i) => (
          <Reveal delay={i * 110} key={layer.name}>
            <LayerCard {...layer} index={i} />
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function LayerCard({ name, role, title, body, without, icon, index }: (typeof layers)[number] & { index: number }) {
  const ref = useSpotlight<HTMLElement>();
  return (
    <article className="k-card k-layer" ref={ref}>
      <div className="k-layer-top">
        <span className="k-layer-icon">{icon}</span>
        <span className="k-layer-num">0{index + 1}</span>
      </div>
      <p className="k-layer-role">{role}</p>
      <h3 className="k-layer-name">{name}</h3>
      <p className="k-layer-title">{title}</p>
      <p className="k-layer-body">{body}</p>
      <p className="k-layer-without">{without}</p>
    </article>
  );
}

function IconWalrus() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <rect x="9" y="12" width="30" height="24" rx="2" />
      <path d="M9 20h30M9 28h30" />
      <path className="k-icon-gold" d="M30 36v4M18 8v4" />
      <circle className="k-icon-gold k-icon-pulse" cx="34" cy="16" r="1.6" />
    </svg>
  );
}
function IconMorse() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="12" cy="24" r="4" />
      <circle className="k-icon-gold" cx="36" cy="24" r="4" />
      <path d="M16 24h4" />
      <path className="k-icon-gold k-icon-draw" d="M20 24h12" />
      <path d="M12 14v-4M36 14v-4" />
    </svg>
  );
}
function IconArc() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path d="M8 34a16 16 0 0 1 32 0" />
      <circle className="k-icon-gold" cx="24" cy="30" r="6" />
      <path className="k-icon-gold" d="M24 27v6M21.5 29h4a1.5 1.5 0 0 1 0 3h-3" />
    </svg>
  );
}

/* ───────────────────────── Proof ───────────────────────── */

export function Proof() {
  const rows = [
    { label: "Blob ID · same before and after", value: story.blobId, href: story.blobUrl, tag: "Walrus" },
    { label: "Original Sui object · deleted (the break)", value: story.originalObject, href: story.originalObjectUrl, tag: "Sui", struck: true },
    { label: "Restored Sui object · new storage", value: story.restoredObject, href: story.restoredObjectUrl, tag: "Sui" },
    { label: `Morse publication · entry ${story.entryId}, revision 1`, value: story.publicationId, tag: "Morse" },
    { label: `Release · ${story.paid} USDC to the rescuer`, value: story.releaseTx, href: story.releaseTxUrl, tag: "Arc" },
    { label: "Rescue contract", value: story.contract, href: story.contractUrl, tag: "Arc" },
  ];
  return (
    <section className="k-section k-proof" id="proof" aria-labelledby="proof-title">
      <div className="k-proof-grid">
        <div className="k-proof-copy">
          <Reveal><p className="k-eyebrow">Verifiable</p></Reveal>
          <Reveal delay={80}>
            <h2 className="k-h2" id="proof-title">Don&apos;t trust us. <em>Check the seam.</em></h2>
          </Reveal>
          <Reveal delay={160}>
            <p className="k-body">
              Every claim on this page points at a public record. The verification runs in your browser against Walrus,
              Sui and Arc, with no wallet and no backend of ours.
            </p>
          </Reveal>
          <Reveal delay={240} className="k-cta-row">
            <Link className="k-btn k-btn-gold" href={`/verify/${story.shardId}`}>
              <span>Run the verification</span>
            </Link>
            <a className="k-btn k-btn-ghost" href={story.repoUrl} rel="noreferrer" target="_blank">
              <span>Read the code</span> <span aria-hidden="true">↗</span>
            </a>
          </Reveal>
        </div>
        <Reveal delay={120}>
          <div className="k-card k-dossier">
            <div className="k-dossier-head">
              <span>Seam dossier · shard {String(story.shardId).padStart(2, "0")}</span>
              <span className="k-dossier-stamp">mended</span>
            </div>
            <ul>
              {rows.map((row) => (
                <ProofRow key={row.label} {...row} />
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function ProofRow({ label, value, href, tag, struck }: { label: string; value: string; href?: string; tag: string; struck?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <li className="k-proof-row">
      <span className="k-proof-tag">{tag}</span>
      <div className="k-proof-main">
        <span className="k-proof-label">{label}</span>
        <code className={`k-mono ${struck ? "k-struck" : ""}`} title={value}>{short(value, 12, 8)}</code>
      </div>
      <div className="k-proof-actions">
        <button
          aria-label={`Copy ${label}`}
          onClick={() => {
            void navigator.clipboard?.writeText(value).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1200);
            });
          }}
          type="button"
        >
          {copied ? "copied" : "copy"}
        </button>
        {href ? (
          <a href={href} rel="noreferrer" target="_blank" aria-label={`Open ${label}`}>
            open ↗
          </a>
        ) : null}
      </div>
    </li>
  );
}

/* ───────────────────────── Beyond ───────────────────────── */

const beyond = [
  { title: "Music", body: "A song in stems. Lose the bassline, and whoever kept it restores the track.", art: <ArtAudio /> },
  { title: "Film", body: "A short film as frames. One missing reel, mended back into the cut.", art: <ArtFilm /> },
  { title: "Archives", body: "Datasets, scans, oral histories: rescued by the communities that kept copies.", art: <ArtArchive /> },
  { title: "Writing", body: "Books and essays in chapters. Every return leaves a visible, dated seam.", art: <ArtText /> },
];

export function Beyond() {
  return (
    <section className="k-section" id="beyond" aria-labelledby="beyond-title">
      <header className="k-section-head">
        <Reveal><p className="k-eyebrow">Beyond the vessel</p></Reveal>
        <Reveal delay={80}>
          <h2 className="k-h2" id="beyond-title">Anything with a content address <em>can be mended.</em></h2>
        </Reveal>
        <Reveal delay={160}>
          <p className="k-body k-narrow">
            Kintsugi #1 is an image, and it is the only work in this submission. The mechanism does not care what the
            bytes are. These are the works it could hold next.
          </p>
        </Reveal>
      </header>
      <div className="k-beyond">
        {beyond.map((item, i) => (
          <Reveal delay={i * 90} key={item.title}>
            <BeyondCard {...item} />
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function BeyondCard({ title, body, art }: (typeof beyond)[number]) {
  const ref = useSpotlight<HTMLElement>();
  return (
    <article className="k-card k-beyond-card" ref={ref}>
      <div className="k-beyond-art">{art}</div>
      <div className="k-beyond-copy">
        <h3>{title}</h3>
        <p>{body}</p>
        <span className="k-soon">future work</span>
      </div>
    </article>
  );
}

function ArtAudio() {
  // Rounded so server and browser render identical attributes (Math.sin differs in the last digits).
  const bars = Array.from({ length: 34 }, (_, i) => Math.round((8 + Math.abs(Math.sin(i * 0.9) * 26 + Math.cos(i * 0.37) * 10)) * 10) / 10);
  return (
    <svg viewBox="0 0 240 90" aria-hidden="true">
      {bars.map((h, i) => (
        <rect className={i >= 14 && i <= 19 ? "k-art-gold" : "k-art-dim"} height={h} key={i} rx="1.5" width="3.6" x={Math.round((6 + i * 6.8) * 10) / 10} y={Math.round((45 - h / 2) * 10) / 10} />
      ))}
    </svg>
  );
}
function ArtFilm() {
  return (
    <svg viewBox="0 0 240 90" aria-hidden="true">
      <rect className="k-art-line" height="62" width="232" x="4" y="14" />
      {Array.from({ length: 5 }, (_, i) => (
        <rect className={i === 2 ? "k-art-gold-stroke" : "k-art-line"} height="42" key={i} width="38" x={14 + i * 45} y="24" />
      ))}
      {Array.from({ length: 14 }, (_, i) => (
        <rect className="k-art-dim" height="4" key={`h${i}`} width="7" x={10 + i * 16.4} y="17" />
      ))}
      {Array.from({ length: 14 }, (_, i) => (
        <rect className="k-art-dim" height="4" key={`b${i}`} width="7" x={10 + i * 16.4} y="69" />
      ))}
    </svg>
  );
}
function ArtArchive() {
  return (
    <svg viewBox="0 0 240 90" aria-hidden="true">
      {Array.from({ length: 6 }, (_, r) =>
        Array.from({ length: 8 }, (_, c) => (
          <rect className={r === 3 && c > 1 && c < 6 ? "k-art-gold" : "k-art-dim"} height="8" key={`${r}-${c}`} rx="1" width="24" x={8 + c * 28.5} y={10 + r * 12.5} />
        )),
      )}
    </svg>
  );
}
function ArtText() {
  return (
    <svg viewBox="0 0 240 90" aria-hidden="true">
      {Array.from({ length: 7 }, (_, i) => (
        <rect className="k-art-dim" height="3" key={i} rx="1.5" width={i === 6 ? 120 : 200 - (i % 3) * 18} x="20" y={12 + i * 10.5} />
      ))}
      <path className="k-art-gold-stroke k-art-seam" d="M60 6 L84 34 L72 48 L104 70 L96 86" />
    </svg>
  );
}

/* ───────────────────────── Honesty + closing ───────────────────────── */

export function Honest() {
  const items = [
    { title: "Real death", body: `Shard ${String(story.shardId).padStart(2, "0")} lives on Walrus mainnet. Its break deleted the real storage object; nothing was simulated.` },
    { title: "Split networks", body: "Storage runs on Walrus and Morse mainnet. Rescue rewards run on the Arc testnet contract." },
    { title: "One trusted verifier", body: "In this MVP our verifier confirms the return. The contract still refuses any blob ID but the original, and pays once." },
    { title: "Eleven drawn shards", body: "The vessel has twelve pieces. One is stored and mortal today; the other eleven are part of the drawing." },
  ];
  return (
    <section className="k-section k-honest" aria-labelledby="honest-title">
      <header className="k-section-head">
        <Reveal><p className="k-eyebrow">Honest by design</p></Reveal>
        <Reveal delay={80}><h2 className="k-h2" id="honest-title">What is real, <em>and what isn&apos;t yet.</em></h2></Reveal>
      </header>
      <div className="k-honest-grid">
        {items.map((item, i) => (
          <Reveal delay={i * 80} key={item.title}>
            <div className="k-honest-item">
              <h3>{item.title}</h3>
              <p>{item.body}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export function Closing() {
  return (
    <section className="k-closing" aria-labelledby="closing-title">
      <div aria-hidden="true" className="k-closing-seam">
        <svg preserveAspectRatio="none" viewBox="0 0 1200 60">
          <path d="M0 34 L180 28 L260 40 L420 22 L520 36 L700 26 L760 38 L940 24 L1040 34 L1200 28" />
        </svg>
      </div>
      <Reveal>
        <h2 className="k-closing-title" id="closing-title">
          Walrus forgets. People remember.
          <br />
          <span className="k-gold-text">Arc pays the ones who remembered.</span>
        </h2>
      </Reveal>
      <Reveal delay={120} className="k-cta-row k-center">
        <Link className="k-btn k-btn-gold" href="/gallery"><span>Enter the gallery</span></Link>
        <Link className="k-btn k-btn-ghost" href="/history"><span>Read the history</span></Link>
      </Reveal>
    </section>
  );
}
