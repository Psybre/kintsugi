import type { Fragment, FragmentState } from "@kintsugi/shared";
import * as walrus from "./walrus";
import * as arc from "./arc";

export async function fragmentState(f: Fragment, epoch?: number): Promise<FragmentState> {
  const [served, st, chain] = await Promise.all([
    walrus.headAggregator(f.originalBlobId).catch(() => false),
    walrus.blobStatus(f.originalBlobId).catch(() => undefined),
    arc.poolOf(f.id).catch(() => ({ pool: 0n, patrons: 0n, restorations: 0n })),
  ]);
  // st undefined = Walrus unreadable: unknown, judged by the aggregator alone (never "broken" on an error).
  const onChainAlive = st === undefined || (st.certified && (st.endEpoch === undefined || epoch === undefined || st.endEpoch > epoch));
  const alive = served && onChainAlive; // on-chain state wins over a caching aggregator
  return {
    id: f.id,
    slug: f.slug,
    status: !alive ? "BROKEN" : chain.restorations > 0n ? "RESTORED" : "ALIVE",
    mortal: f.mortal,
    originalBlobId: f.originalBlobId,
    endEpoch: st?.endEpoch,
    currentEpoch: epoch,
    aggregatorServes: served,
    pool: chain.pool.toString(),
    patrons: Number(chain.patrons),
    restorations: Number(chain.restorations),
  };
}
