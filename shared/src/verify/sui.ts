// Browser-safe Sui reads over GraphQL (public JSON-RPC was deprecated on public fullnodes).
export const SUI_GRAPHQL: Record<"testnet" | "mainnet", string> = {
  testnet: "https://graphql.testnet.sui.io/graphql",
  mainnet: "https://graphql.mainnet.sui.io/graphql",
};

export async function gql<T>(url: string, query: string, signal?: AbortSignal): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query }), signal });
  if (!r.ok) throw new Error(`sui graphql ${r.status}`);
  const j = (await r.json()) as { data?: T; errors?: { message: string }[] };
  if (j.errors?.length || !j.data) throw new Error(`sui graphql: ${j.errors?.[0]?.message ?? "no data"}`);
  return j.data;
}

export interface SuiBlobObject {
  /** False when the object no longer exists (deleted). */
  exists: boolean;
  objectId: string;
  blobIdU256?: string;
  registeredEpoch?: number;
  certifiedEpoch?: number;
  startEpoch?: number;
  endEpoch?: number;
  deletable?: boolean;
  /** Walrus package id, taken from the object's own type. */
  walrusPackage?: string;
}

const id = (s: string) => {
  if (!/^0x[0-9a-fA-F]{1,64}$/.test(s)) throw new Error(`invalid sui object id: ${s}`);
  return s;
};

export async function getBlobObject(url: string, objectId: string, signal?: AbortSignal): Promise<SuiBlobObject> {
  const d = await gql<{ object: null | { asMoveObject: null | { contents: { type: { repr: string }; json: any } } } }>(
    url,
    `{ object(address:"${id(objectId)}"){ asMoveObject{ contents{ type{repr} json } } } }`,
    signal,
  );
  const c = d.object?.asMoveObject?.contents;
  if (!c) return { exists: false, objectId };
  const j = c.json;
  const n = (v: unknown) => (v === null || v === undefined ? undefined : Number(v));
  return {
    exists: true,
    objectId,
    blobIdU256: String(j.blob_id),
    registeredEpoch: n(j.registered_epoch),
    certifiedEpoch: n(j.certified_epoch),
    startEpoch: n(j.storage?.start_epoch),
    endEpoch: n(j.storage?.end_epoch),
    deletable: j.deletable,
    walrusPackage: c.type.repr.split("::")[0],
  };
}

/** Current Walrus epoch = epoch of the latest EpochChangeDone event of the Walrus package. */
export async function getWalrusEpoch(url: string, walrusPackage: string, signal?: AbortSignal): Promise<number | undefined> {
  const d = await gql<{ events: { nodes: { contents: { json: any } }[] } }>(
    url,
    `{ events(last:1, filter:{type:"${id(walrusPackage)}::events::EpochChangeDone"}){ nodes{ contents{ json } } } }`,
    signal,
  );
  const e = d.events.nodes[0]?.contents.json?.epoch;
  return e === undefined ? undefined : Number(e);
}
