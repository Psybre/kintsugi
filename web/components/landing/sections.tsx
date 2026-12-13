"use client";

import Link from "next/link";
import { useRef, useState, type CSSProperties } from "react";

import { HeroVessel } from "@/components/landing/hero-vessel";
import { LiveStatus } from "@/components/landing/live-pill";
import { Lines, Mark, Reveal, useInView } from "@/components/landing/reveal";
import { outlineOf, pointsAttr } from "@/lib/shard-geometry";
import { short, story } from "@/lib/story-facts";
import polygonData from "@/public/art/polygons.json";

const pad = (n: number) => String(n).padStart(2, "0");

/* ───────────────────────── Hero ───────────────────────── */

export function Hero() {
  return (
    <section className="k-hero" aria-labelledby="hero-title">
      <div className="k-hero-copy">
        <Reveal>
          <p className="k-kicker">A mortal artwork on Walrus</p>
        </Reveal>
        <Lines
          as="h1"
          className="k-h1"
          delay={120}
          id="hero-title"
          lines={["Walrus forgets.", <span className="k-leaf" key="b">People remember.</span>]}
        />
        <Reveal delay={450}>
          <p className="k-lede">
            A vessel broken into twelve shards, stored where every file has a date of death. When a shard is lost,
            anyone who kept its exact bytes can return it, and the people who cared pay them in USDC. The repair is
            drawn in gold.
          </p>
        </Reveal>
        <Reveal className="k-cta-row" delay={560}>
          <Link className="k-btn k-btn-primary" href="/gallery">
            Enter the gallery <span aria-hidden="true" className="k-btn-arrow">→</span>
          </Link>
          <a className="k-link" href="#story">
            Follow shard 07
          </a>
        </Reveal>
      </div>

      <figure className="k-hero-art">
        <span aria-hidden="true" className="k-kanji">金継ぎ</span>
        <HeroVessel liveId={story.shardId} />
        <Reveal as="figcaption" className="k-placard" delay={900}>
          <p className="k-placard-title"><i>Kintsugi</i>, 2026</p>
          <dl>
            <dt>Medium</dt>
            <dd>Generative stoneware in twelve shards</dd>
            <dt>Held on</dt>
            <dd>Walrus {story.storageNetwork}, Morse, Arc</dd>
            <dt>Shard {pad(story.shardId)}</dt>
            <dd><LiveStatus id={story.shardId} /></dd>
          </dl>
        </Reveal>
      </figure>

      <a className="k-scroll-cue" href="#idea">
        <i aria-hidden="true" /> Scroll
      </a>
    </section>
  );
}

/* ───────────────────────── Idea ───────────────────────── */

const idea = [
  { left: "The vessel", right: "An image split into twelve shards, each stored as its own Walrus blob." },
  { left: "Breaking", right: "The shard's storage expires or is deleted. Its bytes are really gone." },
  { left: "Keeping a piece", right: "Having downloaded the shard while it was still alive." },
  { left: "Gluing it back", right: "Uploading the exact bytes again: same content, same blob ID." },
  { left: "The gold", right: "USDC pledged by patrons on Arc and paid to the rescuer." },
  { left: "The scar", right: "The Morse revision history: original, then restored, kept for good." },
];

export function Idea() {
  return (
    <section className="k-section k-idea" id="idea" aria-labelledby="idea-title">
      <Mark label="The idea" n="I" />
      <div className="k-idea-grid">
        <div className="k-idea-copy">
          <Reveal>
            <p className="k-idea-kanji" lang="ja">金継ぎ <small lang="en">kintsugi, golden joinery</small></p>
          </Reveal>
          <Lines
            className="k-h2"
            id="idea-title"
            lines={["Broken pottery,", "repaired with gold.", <em key="c">The crack becomes the story.</em>]}
          />
          <Reveal delay={200}>
            <p className="k-body">
              On Walrus, storage is a lease with a public end, and a file&apos;s ID is derived from its content. That
              allows something new: an artwork that can truly die, and a repair nobody can fake.
            </p>
          </Reveal>
        </div>
        <ul className="k-idea-table">
          {idea.map((row, i) => (
            <Reveal as="li" delay={i * 70} key={row.left}>
              <span className="k-idea-left">{row.left}</span>
              <span className="k-idea-right">{row.right}</span>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ───────────────────────── Three layers ───────────────────────── */

const layers = [
  {
    name: "Walrus",
    role: "Memory: where the shard lives",
    title: "Storage that can die",
    body: "Each shard is a blob with a public end epoch. Its blob ID is a fingerprint of the bytes, so the original can always be recognised.",
    without: "Without Walrus, nothing ever breaks.",
  },
  {
    name: "Morse",
    role: "History: what happened to it",
    title: "A scar that stays",
    body: "The shard lives in a Morse entry. A return is published as a new revision, and revision 0 is never erased.",
    without: "Without Morse, the history is lost.",
  },
  {
    name: "Arc",
    role: "Gold: who gets paid",
    title: "Paid to those who remembered",
    body: "Patrons pledge USDC to a shard. The contract releases the pool once, and only for the original blob ID.",
    without: "Without Arc, nobody is paid.",
  },
];

export function Layers() {
  return (
    <section className="k-section" id="layers" aria-labelledby="layers-title">
      <Mark label="How it works" n="III" />
      <div className="k-split-head">
        <Lines className="k-h2" id="layers-title" lines={["Three networks.", <em key="b">One seam.</em>]} />
        <Reveal delay={200}>
          <p className="k-body">Each network does one thing the others cannot. Remove any of them and the work stops making sense.</p>
        </Reveal>
      </div>
      <div className="k-layers">
        {layers.map((layer, i) => (
          <Reveal as="article" className="k-layer" delay={i * 120} key={layer.name}>
            <div className="k-layer-head">
              <h3 className="k-layer-name">{layer.name}</h3>
              <span className="k-layer-n">{["i", "ii", "iii"][i]}</span>
            </div>
            <p className="k-layer-role">{layer.role}</p>
            <p className="k-layer-title">{layer.title}</p>
            <p className="k-layer-body">{layer.body}</p>
            <p className="k-layer-without">{layer.without}</p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/* ───────────────────────── Proof ───────────────────────── */

export function Proof() {
  const rows = [
    { label: "Blob ID, same before and after", value: story.blobId, href: story.blobUrl, tag: "Walrus" },
    { label: "Original storage object, deleted", value: story.originalObject, href: story.originalObjectUrl, tag: "Sui", struck: true },
    { label: "Restored storage object", value: story.restoredObject, href: story.restoredObjectUrl, tag: "Sui" },
    { label: `Publication, entry ${story.entryId}, revision 1`, value: story.publicationId, tag: "Morse" },
    { label: `Release, ${story.paid} USDC to the rescuer`, value: story.releaseTx, href: story.releaseTxUrl, tag: "Arc" },
    { label: "Rescue contract", value: story.contract, href: story.contractUrl, tag: "Arc" },
  ];
  return (
    <section className="k-section k-proof" id="proof" aria-labelledby="proof-title">
      <Mark label="The evidence" n="IV" />
      <div className="k-proof-grid">
        <div className="k-proof-copy">
          <Lines className="k-h2" id="proof-title" lines={["Don’t trust us.", <em key="b">Check the seam.</em>]} />
          <Reveal delay={200}>
            <p className="k-body">
              Every claim on this page points to a public record. The verification runs in your browser against Walrus,
              Sui and Arc, with no wallet and no server of ours in between.
            </p>
          </Reveal>
          <Reveal className="k-cta-row" delay={300}>
            <Link className="k-btn k-btn-primary" href={`/verify/${story.shardId}`}>
              Run the verification <span aria-hidden="true" className="k-btn-arrow">→</span>
            </Link>
            <a className="k-link" href={story.repoUrl} rel="noreferrer" target="_blank">
              Read the code ↗
            </a>
          </Reveal>
        </div>
        <Reveal delay={150}>
          <div className="k-ledger">
            <div className="k-ledger-head">
              <p>
                Shard {pad(story.shardId)}, mended
                <span>Six public records, one repair</span>
              </p>
              <span aria-label="Mended" className="k-seal" lang="ja" title="繕 · mended">繕</span>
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
          aria-label={`Copy: ${label}`}
          className="k-mini"
          data-done={copied}
          onClick={() => {
            void navigator.clipboard?.writeText(value).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1400);
            });
          }}
          type="button"
        >
          {copied ? "Copied" : "Copy"}
        </button>
        {href ? (
          <a aria-label={`Open: ${label}`} className="k-mini" href={href} rel="noreferrer" target="_blank">
            Open ↗
          </a>
        ) : null}
      </div>
    </li>
  );
}

/* ───────────────────────── Beyond ───────────────────────── */

const beyond = [
  { title: "Music", body: "A song stored as stems. Lose the bassline, and whoever kept it restores the track.", art: <ArtAudio /> },
  { title: "Film", body: "A short film stored as reels. A missing reel, mended back into the cut.", art: <ArtFilm /> },
  { title: "Archives", body: "Scans, datasets and oral histories, rescued by the communities that kept copies.", art: <ArtArchive /> },
  { title: "Writing", body: "A book stored by chapter. Each return leaves a visible, dated seam.", art: <ArtText /> },
];

export function Beyond() {
  return (
    <section className="k-section" id="beyond" aria-labelledby="beyond-title">
      <Mark label="Beyond the vessel · future work" n="V" />
      <div className="k-split-head">
        <Lines className="k-h2" id="beyond-title" lines={["Anything with a content address", <em key="b">can be mended.</em>]} />
        <Reveal delay={200}>
          <p className="k-body">
            Kintsugi is an image, and it is the only work in this submission. The mechanism does not care what the bytes
            are. These are works it could hold next; none of them is built yet.
          </p>
        </Reveal>
      </div>
      <div className="k-beyond">
        {beyond.map((item, i) => (
          <Reveal as="article" className="k-beyond-card" delay={i * 100} key={item.title}>
            <div aria-hidden="true" className="k-beyond-art">{item.art}</div>
            <h3>{item.title}</h3>
            <p>{item.body}</p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function ArtAudio() {
  // Rounded so server and browser render identical attributes.
  const bars = Array.from({ length: 34 }, (_, i) => Math.round((8 + Math.abs(Math.sin(i * 0.9) * 26 + Math.cos(i * 0.37) * 10)) * 10) / 10);
  return (
    <svg viewBox="0 0 240 90">
      {bars.map((h, i) => (
        <rect className={i >= 14 && i <= 19 ? "k-art-gold" : "k-art-dim"} height={h} key={i} width="2.6" x={Math.round((8 + i * 6.8) * 10) / 10} y={Math.round((45 - h / 2) * 10) / 10} />
      ))}
    </svg>
  );
}
function ArtFilm() {
  return (
    <svg viewBox="0 0 240 90">
      <rect className="k-art-line" height="62" width="232" x="4" y="14" />
      {Array.from({ length: 5 }, (_, i) => (
        <rect className={i === 2 ? "k-art-gold-stroke" : "k-art-line"} height="42" key={i} width="38" x={14 + i * 45} y="24" />
      ))}
      {Array.from({ length: 14 }, (_, i) => (
        <rect className="k-art-dim" height="3" key={`h${i}`} width="6" x={10 + i * 16.4} y="17.5" />
      ))}
      {Array.from({ length: 14 }, (_, i) => (
        <rect className="k-art-dim" height="3" key={`b${i}`} width="6" x={10 + i * 16.4} y="69.5" />
      ))}
    </svg>
  );
}
function ArtArchive() {
  return (
    <svg viewBox="0 0 240 90">
      {Array.from({ length: 6 }, (_, r) =>
        Array.from({ length: 8 }, (_, c) => (
          <rect className={r === 3 && c > 1 && c < 6 ? "k-art-gold" : "k-art-dim"} height="7" key={`${r}-${c}`} width="24" x={8 + c * 28.5} y={10 + r * 12.5} />
        )),
      )}
    </svg>
  );
}
function ArtText() {
  return (
    <svg viewBox="0 0 240 90">
      {Array.from({ length: 7 }, (_, i) => (
        <rect className="k-art-dim" height="2.4" key={i} width={i === 6 ? 120 : 200 - (i % 3) * 18} x="20" y={12 + i * 10.5} />
      ))}
      <path className="k-art-gold-stroke k-art-seam" d="M60 6 L84 34 L72 48 L104 70 L96 86" />
    </svg>
  );
}

/* ───────────────────────── Honesty + closing ───────────────────────── */

export function Honest() {
  const items = [
    { title: "A real death", body: `Shard ${pad(story.shardId)} lives on Walrus mainnet. Its break deleted the real storage object; nothing was simulated.` },
    { title: "Split networks", body: "Storage runs on Walrus and Morse mainnet. Rescue rewards run on the Arc testnet contract." },
    { title: "One trusted verifier", body: "In this version our verifier confirms the return. The contract still refuses any blob ID but the original, and pays once." },
    { title: "Eleven drawn shards", body: "The vessel has twelve pieces. One is stored and mortal today; the other eleven are part of the drawing." },
  ];
  return (
    <section className="k-section k-honest" aria-labelledby="honest-title">
      <Mark label="Honest by design" n="VI" />
      <div className="k-split-head">
        <Lines className="k-h2" id="honest-title" lines={["What is real,", <em key="b">and what isn’t yet.</em>]} />
      </div>
      <div className="k-honest-grid">
        {items.map((item, i) => (
          <Reveal className="k-honest-item" delay={i * 90} key={item.title}>
            <span>{pad(i + 1)}</span>
            <h3>{item.title}</h3>
            <p>{item.body}</p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

const live = (polygonData.fragments as unknown as { id: number; slug: string; bbox: { x: number; y: number; w: number; h: number } }[]).find((p) => p.id === story.shardId)!;
const liveRim = pointsAttr(outlineOf(story.shardId));

export function Closing() {
  const ref = useRef<SVGSVGElement>(null);
  const visible = useInView(ref, 0.4, true);
  const { x, y, w, h } = live.bbox;
  return (
    <section className="k-closing" aria-labelledby="closing-title">
      <svg aria-hidden="true" className="k-closing-shard" data-visible={visible} ref={ref} viewBox={`${x - 14} ${y - 14} ${w + 28} ${h + 28}`}>
        <defs>
          <linearGradient id="closing-gold" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#f1e2b4" />
            <stop offset="0.4" stopColor="#c9a24f" />
            <stop offset="1" stopColor="#7a5a22" />
          </linearGradient>
        </defs>
        <image height={h} href={`/art/shards/${live.slug}.png`} preserveAspectRatio="none" width={w} x={x} y={y} />
        <polygon className="k-rim-glow" pathLength={100} points={liveRim} />
        <polygon className="k-rim-gold" pathLength={100} points={liveRim} stroke="url(#closing-gold)" style={{ strokeWidth: 4 } as CSSProperties} />
      </svg>
      <Lines
        className="k-closing-title"
        id="closing-title"
        lines={["Walrus forgets. People remember.", <span className="k-leaf" key="b">Arc pays the ones who remembered.</span>]}
      />
      <Reveal className="k-cta-row k-center" delay={300}>
        <Link className="k-btn k-btn-primary" href="/gallery">
          Enter the gallery <span aria-hidden="true" className="k-btn-arrow">→</span>
        </Link>
        <Link className="k-btn k-btn-line" href="/history">Read the history</Link>
      </Reveal>
    </section>
  );
}
