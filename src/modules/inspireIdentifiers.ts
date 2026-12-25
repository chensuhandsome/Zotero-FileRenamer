/** Read identifiers without modifying bibliographic fields or guessing from the title. */
function field(item: Zotero.Item, name: string): string {
  const value = item.getField(name);
  return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
}

function recid(value?: string): string | null {
  if (!value || !/^\d+$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? String(id) : null;
}

const INSPIRE_LINK = /^(?:(?:https?:)?\/\/)?(?:www\.)?inspirehep\.net\//i;
const RECORD_PATH = /^\/?(?:api\/)?(?:literature|record)\/(\d+)(?=[/?#]|$)/i;
const INSPIRE_ID = /^\s*inspire(?:[ -]?hep)?\s*(?:recid|id)\s*:\s*(\d+)\s*$/i;

/** References in the INSPIRE response may use paths relative to inspirehep.net. */
export function extractRecidFromRef(ref: unknown): string | null {
  if (typeof ref !== "string") return null;
  const path = ref.trim().replace(INSPIRE_LINK, "");
  return recid(path.match(RECORD_PATH)?.[1]);
}

export function deriveRecidFromItem(item: Zotero.Item): string | null {
  const archive = field(item, "archive");
  const location = recid(field(item, "archiveLocation"));
  if (location && /^inspire(?:[ -]?hep)?$/i.test(archive)) return location;

  const url = field(item, "url");
  const fromURL = INSPIRE_LINK.test(url) && extractRecidFromRef(url);
  if (fromURL) return fromURL;

  for (const line of field(item, "extra").split(/\r?\n/)) {
    if (/^FileRenamer(?:Base|Basic|Derived)?:/.test(line)) continue;
    const id = recid(line.match(INSPIRE_ID)?.[1]);
    if (id) return id;
    const text = line.replace(/^\s*(?:inspire(?:[ -]?hep)?|url):/i, "");
    for (const token of text.split(/[\s<>()"]+/)) {
      if (!INSPIRE_LINK.test(token)) continue;
      const linked = extractRecidFromRef(token.replace(/[.,;]$/, ""));
      if (linked) return linked;
    }
  }

  // Older FileRenamer libraries sometimes contain only a numeric Archive Location.
  return archive ? null : location;
}

function parseDOI(value = ""): string | undefined {
  const bare = value.replace(/^doi:\s*/i, "");
  const link = bare.match(/^https?:\/\/(?:dx\.)?doi\.org\/([^?#]+)/i);
  try {
    const doi = link ? decodeURIComponent(link[1]) : bare;
    if (/^10\.\d{4,9}\/\S+$/.test(doi)) return doi.toLowerCase();
  } catch {
    // Invalid URL encoding. Try another source.
  }
}

function parseArxiv(value = ""): string | undefined {
  const id = value.toLowerCase()
    .replace(/^https?:\/\/(?:(?:www|export)\.)?arxiv\.org\/(?:abs|pdf|html)\//, "")
    .replace(/^(?:arxiv:\s*|10\.48550\/arxiv\.)/, "")
    .replace(/[?#].*$/, "")
    .replace(/(?:v[1-9]\d*)?(?:\.pdf|\/|\s*\[[^\]]+\])?$/, "");
  if (/^\d{2}(?:0[1-9]|1[0-2])\.\d{4,5}$/.test(id)) return id;
  const legacy = id.match(/^([a-z-]+)(?:\.[a-z-]+)?\/(\d{2}(?:0[1-9]|1[0-2])\d{3})$/);
  if (legacy) return legacy[1] + "/" + legacy[2];
}

export function externalIdentifiers(item: Zotero.Item): { doi?: string; arxiv?: string } {
  const extra = field(item, "extra");
  const url = field(item, "url");
  const doi = parseDOI(field(item, "DOI"))
    ?? parseDOI(extra.match(/^[ \t]*doi:[ \t]*(\S+)/im)?.[1])
    ?? parseDOI(url);
  const repository = field(item, "repository");
  const archiveID = field(item, "archiveID");
  const isArxiv = !repository || /^arxiv$/i.test(repository) || /^arxiv:/i.test(archiveID);
  const arxiv = parseArxiv(isArxiv ? archiveID : "")
    ?? parseArxiv(extra.match(/^[ \t]*(?:arxiv|_?eprint):[ \t]*([^\s\[]+)/im)?.[1])
    ?? parseArxiv(url)
    ?? parseArxiv(doi)
    ?? parseArxiv(field(item, "journalAbbreviation").match(/^arxiv:.+/i)?.[0])
    ?? parseArxiv(/^arxiv$/i.test(field(item, "archive")) ? field(item, "archiveLocation") : "");
  return { doi, arxiv };
}
