import { extractRecidFromRef } from "./inspireIdentifiers";
import { Settings } from "./settings";

export class MissingRootError extends Error {}

// https://github.com/inspirehep/rest-api-doc
const LITERATURE = "https://inspirehep.net/api/literature";
const PAGE_SIZE = 1000;
const RESULT_WINDOW = 10000;
const requests: number[] = [];
let blockedUntil = 0;

// The 15 requests / 5 seconds limit applies across manual and background work.
async function waitForSlot(): Promise<void> {
  while (true) {
    const now = Date.now();
    while (requests.length && requests[0] <= now - 5100) requests.shift();
    const waitUntil = Math.max(blockedUntil, requests.length >= 15 ? requests[0] + 5100 : 0);
    if (waitUntil <= now) {
      requests.push(now);
      return;
    }
    await new Promise(resolve => setTimeout(resolve, waitUntil - now));
  }
}

interface Reference {
  record?: { $ref?: string };
  reference?: { urls?: { value: string }[] };
}

interface Hit {
  id?: string | number;
  metadata: {
    control_number?: number;
    earliest_date?: string;
    references?: Reference[];
    dois?: { value: string }[];
    arxiv_eprints?: { value: string }[];
  };
}

function recordID(hit: Hit): string {
  const id = String(hit.metadata?.control_number ?? hit.id);
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
    throw new Error("Missing or invalid INSPIRE record number");
  }
  return id;
}

async function search(query: string, fields: string, size: number, page = 1):
  Promise<{ total: number; hits: Hit[] }> {
  const url = `${LITERATURE}?q=${encodeURIComponent(query)}&fields=${fields}`
    + `&sort=mostrecent&size=${size}&page=${page}`;
  for (let attempt = 0; ; attempt++) {
    await waitForSlot();
    if (typeof addon !== "undefined" && !addon.data.alive) throw new Error("Plugin stopped");
    if (Settings.offlineMode) throw new Error("Offline mode");
    const response = await Zotero.HTTP.request("GET", url, {
      noCache: true, timeout: 30000, successCodes: false, errorDelayMax: 0,
    });
    if (response.status === 429) {
      blockedUntil = Date.now() + 5100;
      if (!attempt) continue;
    }
    if (response.status !== 200) throw new Error(`INSPIRE HTTP ${response.status}`);
    const result = JSON.parse(response.responseText)?.hits;
    const total = result?.total?.value ?? result?.total;
    if (!Number.isSafeInteger(total) || total < 0 || !Array.isArray(result?.hits)
      || result.total?.relation === "gte" || result.hits.length > total) {
      throw new Error("Invalid or incomplete INSPIRE search result");
    }
    return { total, hits: result.hits };
  }
}

export async function lookupIdentifier(kind: "doi" | "arxiv", value: string): Promise<string | null> {
  const query = kind === "doi" ? `doi:${JSON.stringify(value)}` : `arxiv:${value}`;
  const field = kind === "doi" ? "dois" : "arxiv_eprints";
  const { hits, total } = await search(query, `control_number,${field}`, 2);
  if (total === 0) return null;
  if (total !== 1 || !hits[0]?.metadata?.[field]?.some(entry =>
    entry.value.toLowerCase() === value)) {
    throw new Error(`Ambiguous or mismatched ${kind} result`);
  }
  return recordID(hits[0]);
}

export async function fetchReferences(recid: string): Promise<Map<string, number>> {
  // A filtered search avoids downloading the paper's full list of authors.
  const { total, hits } = await search(`recid:${recid}`, "control_number,references", 1);
  const hit = hits[0];
  if (total !== 1 || !hit?.metadata || recordID(hit) !== recid) {
    throw new MissingRootError("INSPIRE record missing or mismatched");
  }
  // INSPIRE omits this field for papers without a bibliography.
  const { references = [] } = hit.metadata;
  if (!Array.isArray(references)) throw new Error("Invalid INSPIRE bibliography");
  const positions = new Map<string, number>();
  references.forEach((reference, index) => {
    const id = extractRecidFromRef(reference.record?.$ref)
      ?? reference.reference?.urls?.map(url => extractRecidFromRef(url.value)).find(Boolean);
    // Unlinked entries still occupy a position. Use the first occurrence of a paper.
    if (id && !positions.has(id)) positions.set(id, index + 1);
  });
  return positions;
}

export async function fetchCitations(recid: string): Promise<Map<string, number>> {
  const dates = new Map<string, string>();

  async function readRange(low: number, high?: number): Promise<void> {
    const range = high !== undefined ? ` AND recid:${low}->${high}`
      : low > 1 ? ` AND recid:>${low - 1}` : "";
    const query = `refersto:recid:${recid}${range}`;
    const readPage = (page: number) => search(query, "control_number,earliest_date", PAGE_SIZE, page);
    const first = await readPage(1);
    const before = dates.size;
    if (first.total > RESULT_WINDOW) {
      // INSPIRE refuses pages past hit 10,000. Partition by disjoint record
      // numbers, since one publication may have several different dates.
      const pivot = high === undefined ? Math.max(1000000, low * 2) : Math.floor((low + high) / 2);
      if (low === high || !Number.isSafeInteger(pivot)) throw new Error("Invalid citation range");
      await readRange(low, pivot);
      await readRange(pivot + 1, high);
    } else {
      for (let page = 1; ; page++) {
        const result = page === 1 ? first : await readPage(page);
        if (result.total !== first.total || (!result.hits.length && result.total > 0)) {
          throw new Error("INSPIRE citation list changed during pagination");
        }
        for (const hit of result.hits) {
          const id = recordID(hit);
          if (dates.has(id) || Number(id) < low || (high !== undefined && Number(id) > high)) {
            throw new Error("Overlapping INSPIRE citation pages");
          }
          const date = hit.metadata?.earliest_date;
          dates.set(id, date && /^\d{4}(-\d{2}){0,2}$/.test(date) ? date : "unknown");
        }
        if (dates.size - before >= first.total) break;
      }
    }
    if (dates.size - before !== first.total) throw new Error("Incomplete INSPIRE citation list");
  }

  await readRange(1);
  // Literature searches don't support dateasc. Sort once across all pages.
  const sorted = [...dates].sort(([idA, a], [idB, b]) =>
    a === b ? Number(idA) - Number(idB) : a < b ? -1 : 1);
  return new Map(sorted.map(([id], index) => [id, index + 1]));
}
