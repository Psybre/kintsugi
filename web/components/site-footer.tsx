import Image from "next/image";
import Link from "next/link";

import { short, story } from "@/lib/story-facts";

export function SiteFooter() {
  return (
    <footer className="k-footer">
      <div className="k-footer-inner">
        <div>
          <Image alt="Kintsugi" className="k-footer-logo" height={168} src="/brand/kintsugi-logo.png" width={720} />
          <p className="k-footer-note">A mortal artwork on Walrus, repaired by memory and rewarded on Arc. Built in Costa Rica.</p>
        </div>
        <dl className="k-footer-facts">
          <div>
            <dt>Rescue contract, Arc testnet</dt>
            <dd><a href={story.contractUrl} rel="noreferrer" target="_blank">{short(story.contract, 8, 6)} ↗</a></dd>
          </div>
          <div>
            <dt>Morse publication, mainnet</dt>
            <dd><code>{short(story.publicationId, 8, 6)}</code></dd>
          </div>
          <div>
            <dt>Shard {String(story.shardId).padStart(2, "0")} blob</dt>
            <dd><a href={story.blobUrl} rel="noreferrer" target="_blank">{short(story.blobId, 8, 6)} ↗</a></dd>
          </div>
          <div>
            <dt>Source</dt>
            <dd><a href={story.repoUrl} rel="noreferrer" target="_blank">github.com/Psybre/kintsugi ↗</a></dd>
          </div>
        </dl>
        <nav aria-label="Footer" className="k-footer-nav">
          <Link href="/">Story</Link>
          <Link href="/gallery">Gallery</Link>
          <Link href="/verify/7">Verify</Link>
          <Link href="/history">History</Link>
        </nav>
      </div>
    </footer>
  );
}
