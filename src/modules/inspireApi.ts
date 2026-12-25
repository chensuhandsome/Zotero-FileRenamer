import { fetchCitations, fetchReferences, lookupIdentifier, MissingRootError } from "./inspireClient";
import { deriveRecidFromItem, externalIdentifiers } from "./inspireIdentifiers";
import { sides, type RelationDatabase, type Side } from "./relationDatabase";
import { Settings } from "./settings";

export interface BaseItemData {
  references: Map<string, number>;
  citations: Map<string, number>;
  confirmed: Record<Side, boolean>;
  refreshed: boolean;
}

function isRecent(timestamp: number): boolean {
  const age = Date.now() - timestamp;
  return timestamp > 0 && age >= 0 && age < Settings.minimumUpdateIntervalHours * 3600000;
}

/** Called only from Update. Re-read SQLite even when no network fetch is due. */
export async function fetchBaseItemData(
  store: RelationDatabase,
  recid: string,
  warnings: string[],
): Promise<BaseItemData> {
  const result: BaseItemData = {
    references: new Map(), citations: new Map(),
    confirmed: { references: false, citations: false },
    refreshed: false,
  };
  let missingRoot = false;
  for (const side of sides) {
    const cached = await store.list(recid, side);
    if (cached) result[side] = cached.positions;

    // A citation search for a missing or merged record can misleadingly
    // return zero hits. Never invalidate prior labels from such a response.
    if (missingRoot) continue;
    if (Settings.offlineMode || (cached && isRecent(cached.timestamp))) {
      result.confirmed[side] = !!cached && cached.timestamp > 0;
      if (!cached) warnings.push(`No offline ${side} for INSPIRE ${recid}.`);
      continue;
    }
    let positions: Map<string, number>;
    try {
      positions = await (side === "references" ? fetchReferences(recid) : fetchCitations(recid));
    } catch (err) {
      if (err instanceof MissingRootError) missingRoot = true;
      Zotero.logError(`[FileRenamer] Failed to refresh ${side} for ${recid}: ${err}`);
      warnings.push(`Could not refresh ${side} for INSPIRE ${recid}. Keeping previous data.`);
      continue;
    }
    await store.replaceList(recid, side, positions);
    result[side] = positions;
    result.confirmed[side] = true;
    result.refreshed = true;
  }
  return result;
}

/** Only resolve the roots and selected papers. No bibliography fields are rewritten. */
export async function resolveItemRecids(
  store: RelationDatabase,
  items: Zotero.Item[],
  warnings: string[],
): Promise<Map<Zotero.Item, string>> {
  const recids = new Map<Zotero.Item, string>();
  const checked = new Map<string, string | null>();
  for (const item of items) {
    if (typeof addon !== "undefined" && !addon.data.alive) break;
    const direct = deriveRecidFromItem(item);
    if (direct) {
      recids.set(item, direct);
      continue;
    }
    const identifiers = externalIdentifiers(item);
    for (const kind of ["arxiv", "doi"] as const) {
      const value = identifiers[kind];
      if (!value) continue;
      const key = `${kind}:${value}`;
      if (!checked.has(key)) {
        const cached = await store.identifier(kind, value);
        let id = cached?.recid ?? null;
        if (!Settings.offlineMode && (!cached || !isRecent(cached.timestamp))) {
          let match: string | null | undefined;
          try {
            match = await lookupIdentifier(kind, value);
          } catch (err) {
            Zotero.logError(`[FileRenamer] INSPIRE ${kind} lookup failed: ${err}`);
            warnings.push(`Failed to verify ${key} with INSPIRE.`);
          }
          // Cache a confirmed "no match", but never timestamp a failed request.
          if (match !== undefined) {
            await store.saveIdentifier(kind, value, match);
            id = match;
          }
        }
        checked.set(key, id);
      }
      const id = checked.get(key);
      if (id) {
        recids.set(item, id);
        break;
      }
    }
  }
  return recids;
}
