import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MorseUnavailable } from "../src/verify/index";
import { suiMorseReader } from "../src/verify/morse-sui";

const publication = readFileSync(new URL("./fixtures/morse-publication.json", import.meta.url), "utf8");
const entry = readFileSync(new URL("./fixtures/morse-entry-0.json", import.meta.url), "utf8");
const publicationId = "0x4c5a11ea2b3a1c4122cd1786e68069c5e5759827441593d6be45c2f5f2e9af6e";

afterEach(() => vi.restoreAllMocks());

function jsonResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "content-type": "application/json" } });
}

describe("sui morse reader", () => {
  it("reads revision 0 and revision 1 from the publication table", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(publication))
      .mockResolvedValueOnce(jsonResponse(entry));
    vi.stubGlobal("fetch", fetchMock);
    const view = await suiMorseReader({ graphqlUrl: "https://graphql.example/graphql", publicationId })(0);
    expect(view.revisions).toEqual([
      {
        index: 0,
        blobObjectId: "0x7402604759468c64bd86ed834bac60b0974e2739376a10723ea856abf2696f12",
        author: "0xdf4cd480d234564fada469662064d98dc42b6097a97840caecf8dd616fdf66af",
      },
      {
        index: 1,
        blobObjectId: "0x55d28f3d1f210def0fc310e63ceae3bc21bc325b3d370560b31e4ba0a3d5b410",
        author: "0xdf4cd480d234564fada469662064d98dc42b6097a97840caecf8dd616fdf66af",
      },
    ]);
    const second = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body)) as { query: string };
    expect(second.query).toContain("0x7123da888416e4089ee6f9b6d9cdbce3abec33367502369ac0cc4c496cb36071");
    expect(second.query).toContain("AAAAAAAAAAA=");
  });

  it("throws MorseUnavailable when GraphQL is down", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse("no", 503)));
    const read = suiMorseReader({ graphqlUrl: "https://graphql.example/graphql", publicationId });
    await expect(read(0)).rejects.toBeInstanceOf(MorseUnavailable);
  }, 15_000);

  it("throws a normal error when the entry does not exist", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce(jsonResponse(publication))
      .mockResolvedValueOnce(jsonResponse(JSON.stringify({ data: { multiGetDynamicFields: [null] } }))));
    const read = suiMorseReader({ graphqlUrl: "https://graphql.example/graphql", publicationId });
    const error = await read(9).then(() => undefined, (reason: unknown) => reason);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(MorseUnavailable);
    expect((error as Error).message).toMatch(/not found/);
  });
});
