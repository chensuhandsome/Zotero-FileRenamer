import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const request = vi.fn();
const getPref = vi.fn();
let client: typeof import("../src/modules/inspireClient");

beforeEach(async () => {
  vi.resetModules();
  request.mockReset();
  getPref.mockReset().mockReturnValue(false);
  vi.stubGlobal("Zotero", { HTTP: { request }, Prefs: { get: getPref } });
  client = await import("../src/modules/inspireClient");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function response(hits: unknown[], total = hits.length) {
  return { status: 200, responseText: JSON.stringify({ hits: { total, hits } }) };
}

function params(call = 0) {
  return new URL(request.mock.calls[call][1]).searchParams;
}

describe("INSPIRE records", () => {
  it("preserves bibliography positions, including gaps and the first occurrence of duplicates", async () => {
    const references = [
      { record: { $ref: "https://inspirehep.net/api/literature/42" } },
      { reference: { label: "unlinked" } },
      { record: { $ref: "/api/literature/42" } },
      { reference: { urls: [{ value: "https://inspirehep.net/record/51" }] } },
    ];
    request.mockResolvedValue(response([{ id: "7", metadata: { references } }]));
    expect(await client.fetchReferences("7")).toEqual(new Map([["42", 1], ["51", 4]]));
    expect(params().get("q")).toBe("recid:7");
  });

  it("distinguishes a paper with no references from a missing or mismatched record", async () => {
    request.mockResolvedValueOnce(response([{ id: "7", metadata: {} }]))
      .mockResolvedValueOnce(response([]))
      .mockResolvedValueOnce(response([{ id: "8", metadata: {} }]));
    expect(await client.fetchReferences("7")).toEqual(new Map());
    await expect(client.fetchReferences("7")).rejects.toThrow();
    await expect(client.fetchReferences("7")).rejects.toThrow();
  });

  it.each([
    ["doi", "10.1103/physrevlett.19.1264", "dois", 'doi:"10.1103/physrevlett.19.1264"'],
    ["arxiv", "hep-th/9711200", "arxiv_eprints", "arxiv:hep-th/9711200"],
  ] as const)("accepts only a unique, exact %s match", async (kind, value, field, query) => {
    const hit = { metadata: { control_number: 42, [field]: [{ value: value.toUpperCase() }] } };
    request.mockResolvedValueOnce(response([hit]))
      .mockResolvedValueOnce(response([]))
      .mockResolvedValueOnce(response([hit, hit]))
      .mockResolvedValueOnce(response([hit]));
    expect(await client.lookupIdentifier(kind, value)).toBe("42");
    expect(params().get("q")).toBe(query);
    expect(await client.lookupIdentifier(kind, value)).toBeNull();
    await expect(client.lookupIdentifier(kind, value)).rejects.toThrow();
    await expect(client.lookupIdentifier(kind, value + "0")).rejects.toThrow();
  });
});

describe("citing papers", () => {
  it("sorts all pages oldest first, breaking ties by record number and putting undated papers last", async () => {
    const hits = Array.from({ length: 999 }, (_, i) => ({
      id: String(1000 - i), metadata: { earliest_date: "2024-02" },
    }));
    request.mockResolvedValueOnce(response([{ id: "1" }, ...hits], 1001))
      .mockResolvedValueOnce(response([{ metadata: { control_number: 1001, earliest_date: "1995" } }], 1001));
    const result = await client.fetchCitations("7");
    expect(result.size).toBe(1001);
    expect([result.get("1001"), result.get("2"), result.get("10"), result.get("1")])
      .toEqual([1, 2, 10, 1001]);
    expect(params().get("q")).toBe("refersto:recid:7");
    expect(params().get("sort")).toBe("mostrecent");
    expect(params(1).get("page")).toBe("2");
  });

  it("partitions searches exceeding INSPIRE's 10,000-result limit before numbering", async () => {
    const ids = Array.from({ length: 10000 }, (_, i) => ({ id: i + 1 }));
    request.mockImplementation((_method, url) => {
      const query = new URL(url).searchParams;
      const start = (Number(query.get("page")) - 1) * 1000;
      switch (query.get("q")) {
        case "refersto:recid:7":
          return response(ids.slice(0, 1000), 10001);
        case "refersto:recid:7 AND recid:1->1000000":
          return response(ids.slice(start, start + 1000), ids.length);
        case "refersto:recid:7 AND recid:>1000000":
          return response([{ id: 1000001, metadata: { earliest_date: "1990" } }]);
        default:
          throw new Error("Unexpected query: " + url);
      }
    });
    const result = await client.fetchCitations("7");
    expect(result.size).toBe(10001);
    expect(result.get("1000001")).toBe(1);
    expect(result.get("10000")).toBe(10001);
  });

  it.each([
    { status: 200, responseText: "{}" },
    { status: 503, responseText: "unavailable" },
    response([{ id: "1" }], 2),
    response([], 2),
    response([{ id: "2" }], 3),
  ])("rejects a failed, repeated or inconsistent second page %#", async second => {
    request.mockResolvedValueOnce(response([{ id: "1" }], 2)).mockResolvedValueOnce(second);
    await expect(client.fetchCitations("7")).rejects.toThrow();
    expect(request).toHaveBeenCalledTimes(2);
  });
});

describe("network limits", () => {
  it("makes no request in offline mode", async () => {
    getPref.mockReturnValue(true);
    await expect(client.fetchCitations("7")).rejects.toThrow(/offline/i);
    expect(request).not.toHaveBeenCalled();
  });

  it("waits at least five seconds before retrying a 429", async () => {
    vi.useFakeTimers();
    request.mockResolvedValueOnce({ status: 429 }).mockResolvedValueOnce(response([]));
    const pending = client.fetchCitations("7");
    await vi.advanceTimersByTimeAsync(4999);
    expect(request).toHaveBeenCalledTimes(1);
    await vi.runAllTimersAsync();
    expect(await pending).toEqual(new Map());
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("shares the 15-request window among concurrent calls", async () => {
    vi.useFakeTimers();
    request.mockResolvedValue(response([]));
    const pending = Promise.all(Array.from({ length: 16 }, () => client.fetchCitations("7")));
    await vi.advanceTimersByTimeAsync(4999);
    expect(request).toHaveBeenCalledTimes(15);
    await vi.runAllTimersAsync();
    await pending;
    expect(request).toHaveBeenCalledTimes(16);
  });
});
