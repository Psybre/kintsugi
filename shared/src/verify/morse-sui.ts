// Keyless Morse reads. A publication is a shared object; each collection keeps entries in a
// Sui Table. Entry 0 of collection "shards" is the dynamic field u64(0) of that table.
import { withRetry } from "./logs";
import { MorseUnavailable, type MorseEntryView, type MorseReader } from "./index";

const suiId = (s: string) => {
  if (!/^0x[0-9a-fA-F]{1,64}$/.test(s)) throw new Error(`invalid sui object id: ${s}`);
  return s;
};

/** Little-endian u64, the BCS of a Morse entry id, as the base64 GraphQL expects. */
function u64Bcs(entryId: string | number): string {
  let n: bigint;
  try {
    n = typeof entryId === "bigint" ? entryId : BigInt(entryId);
  } catch {
    throw new Error(`invalid morse entry id: ${entryId}`);
  }
  if (n < 0n || n > 0xffff_ffff_ffff_ffffn) throw new Error(`invalid morse entry id: ${entryId}`);
  const bytes = new Uint8Array(8);
  for (let i = 0; i < 8; i++) {
    bytes[i] = Number(n & 0xffn);
    n >>= 8n;
  }
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function post(url: string, query: string): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query }),
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    throw new MorseUnavailable(`sui graphql unreachable (${message.slice(0, 80)})`);
  }
  if (response.status === 429 || response.status >= 500) throw new MorseUnavailable(`sui graphql ${response.status}`);
  if (!response.ok) throw new Error(`sui graphql ${response.status}`);
  const body = (await response.json()) as { data?: unknown; errors?: { message: string }[] };
  if (body.errors?.length && body.data == null) throw new Error(`sui graphql: ${body.errors[0]?.message ?? "no data"}`);
  if (body.data == null) throw new MorseUnavailable("sui graphql: no data");
  return body.data;
}

interface PublicationJson {
  collections?: { contents?: { key?: string; value?: { entries?: { id?: string } } }[] };
}

function entryTableId(data: unknown, collection: string): string {
  const json = (data as { object?: { asMoveObject?: { contents?: { json?: PublicationJson } } } }).object
    ?.asMoveObject?.contents?.json;
  if (!json) throw new Error("morse publication not found");
  const row = json.collections?.contents?.find((item) => item.key === collection);
  const id = row?.value?.entries?.id;
  if (!id) throw new Error(`morse collection not found: ${collection}`);
  return suiId(id);
}

interface EntryJson {
  revisions?: {
    blob_ref?: { "@variant"?: string; pos0?: string };
    author?: string;
  }[];
}

function revisionsOf(data: unknown, entryId: string | number): MorseEntryView["revisions"] {
  const field = (data as { multiGetDynamicFields?: ({ value?: { __typename?: string; json?: EntryJson } } | null)[] })
    .multiGetDynamicFields?.[0];
  const json = field?.value?.__typename === "MoveValue" ? field.value.json : undefined;
  if (!json?.revisions) throw new Error(`morse entry ${entryId} not found`);
  return json.revisions.map((revision, index) => ({
    index,
    blobObjectId: revision.blob_ref?.["@variant"] === "Blob" ? revision.blob_ref.pos0 : undefined,
    author: revision.author,
  }));
}

/**
 * Reads a public Morse entry from Sui GraphQL. No key, no CLI.
 * `collection` defaults to `shards`. Transport failures (network, 429, 5xx) throw {@link MorseUnavailable}.
 * A missing publication, collection or entry throws a normal Error.
 */
export function suiMorseReader(opts: { graphqlUrl: string; publicationId: string; collection?: string }): MorseReader {
  const collection = opts.collection ?? "shards";
  const publicationId = suiId(opts.publicationId);
  return async (entryId) => {
    const bcs = u64Bcs(entryId);
    const publication = await withRetry(() => post(
      opts.graphqlUrl,
      `{ object(address:"${publicationId}"){ asMoveObject{ contents{ json } } } }`,
    ));
    const table = entryTableId(publication, collection);
    const field = await withRetry(() => post(
      opts.graphqlUrl,
      `{ multiGetDynamicFields(keys:[{parent:"${table}", name:{type:"u64", bcs:"${bcs}"}}]){ value{ __typename ... on MoveValue{ json } } } }`,
    ));
    return { revisions: revisionsOf(field, entryId) };
  };
}
