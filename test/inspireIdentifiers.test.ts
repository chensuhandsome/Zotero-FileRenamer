import { describe, expect, it } from "vitest";
import {
  deriveRecidFromItem,
  externalIdentifiers,
  extractRecidFromRef,
} from "../src/modules/inspireIdentifiers";

function item(fields: Record<string, string | number | undefined>): Zotero.Item {
  return { getField: (name: string) => fields[name] ?? "" } as Zotero.Item;
}

describe("INSPIRE records", () => {
  it("keeps legacy Archive Location IDs and prefers explicitly identified sources", () => {
    const url = "https://inspirehep.net/literature/45";
    expect(deriveRecidFromItem(item({ archiveLocation: " 012 " }))).toBe("12");
    expect(deriveRecidFromItem(item({ archiveLocation: 12, url }))).toBe("45");
    expect(deriveRecidFromItem(item({ archive: "INSPIRE", archiveLocation: 12, url }))).toBe("12");
    expect(deriveRecidFromItem(item({ archive: "JSTOR", archiveLocation: 12 }))).toBeNull();
  });

  it.each([
    "INSPIRE recid: 45",
    "INSPIRE-HEP ID: 45",
    "INSPIRE:https://inspirehep.net/literature/45",
    "More details (https://inspirehep.net/record/45).",
    "URL: http://www.inspirehep.net/api/literature/45/?format=json",
  ])("reads Extra containing %s", extra => {
    expect(deriveRecidFromItem(item({ extra: "Other line\n" + extra }))).toBe("45");
  });

  it("allows relative literature paths only for API references", () => {
    expect(extractRecidFromRef("/api/literature/45")).toBe("45");
    expect(extractRecidFromRef("literature/45#references")).toBe("45");
    expect(deriveRecidFromItem(item({ url: "/api/literature/45" }))).toBeNull();
  });

  it.each([
    "https://inspirehep.net/api/data/45",
    "https://notinspirehep.net/literature/45",
    "https://example.org/?link=https://inspirehep.net/literature/45",
    "https://inspirehep.net/literature/45abc",
    "https://inspirehep.net/literature/0",
    "https://inspirehep.net/literature/9007199254740993",
  ])("does not use %s as a literature ID", url => {
    expect(extractRecidFromRef(url)).toBeNull();
    expect(deriveRecidFromItem(item({ url, extra: url }))).toBeNull();
  });

  it("does not confuse managed titles or citation counts with IDs", () => {
    const extra = "45 citations (INSPIRE 2026/1/1)\nFileRenamerBase: https://inspirehep.net/literature/45";
    expect(deriveRecidFromItem(item({ extra }))).toBeNull();
    expect(extractRecidFromRef({})).toBeNull();
  });
});

describe("external identifiers", () => {
  it("reads DOI and arXiv together", () => {
    expect(externalIdentifiers(item({
      DOI: "doi:10.1103/PhysRevLett.19.1264",
      extra: "Other line\narXiv: 1207.7214v3 [hep-ph]",
    }))).toEqual({ doi: "10.1103/physrevlett.19.1264", arxiv: "1207.7214" });
  });

  it("accepts DOI resolver links in URL, DOI or Extra", () => {
    const link = "https://doi.org/10.1000%2FTest?lang=en";
    for (const fields of [{ url: link }, { DOI: link }, { extra: "DOI: " + link }]) {
      expect(externalIdentifiers(item(fields)).doi).toBe("10.1000/test");
    }
  });

  it.each([
    [{ archiveID: "arXiv:2402.00011v2" }, "2402.00011"],
    [{ archive: "arXiv", archiveLocation: "hep-th/9901001" }, "hep-th/9901001"],
    [{ url: "https://arxiv.org/pdf/hep-ph/0603175v3.pdf?dl=1" }, "hep-ph/0603175"],
    [{ url: "https://arxiv.org/abs/1207.7214v2" }, "1207.7214"],
    [{ DOI: "10.48550/arXiv.2402.00011" }, "2402.00011"],
    [{ extra: "_eprint: math.GT/0309136" }, "math/0309136"],
    [{ journalAbbreviation: "arXiv:2402.00011 [hep-ph]" }, "2402.00011"],
  ] as const)("recognizes %o", (fields, expected) => {
    expect(externalIdentifiers(item(fields)).arxiv).toBe(expected);
  });

  it("ignores title text, unrelated URLs, free-form notes and malformed IDs", () => {
    expect(externalIdentifiers(item({
      url: "https://other.net/abs/2402.00011",
      DOI: "https://doi.org/10.1010/%GG",
      repository: "Local archive",
      archiveID: "2402.00011",
      title: "arXiv:2402.00011",
      extra: "See DOI: 10.1010/xyz and arXiv:2402.00011\narXiv:2413.00011",
    }))).toEqual({});
  });
});
