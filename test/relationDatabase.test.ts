import { posix } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { withRelationDatabase } from "../src/modules/relationDatabase";
import { createTestSqlite } from "./sqlite";

let sqlite: ReturnType<typeof createTestSqlite>;
let files: Record<string, unknown>;
let prefs: Record<string, unknown>;

beforeEach(() => {
  sqlite = createTestSqlite();
  files = {};
  prefs = {};
  vi.stubGlobal("Zotero", {
    DataDirectory: { dir: "/data" },
    DB: { Sqlite: sqlite.Sqlite },
    Prefs: { get: (key: string) => JSON.stringify(prefs[key.split(".").pop()!]) },
    logError: vi.fn(),
  });
  vi.stubGlobal("PathUtils", { join: posix.join, filename: posix.basename });
  vi.stubGlobal("IOUtils", {
    makeDirectory: vi.fn(),
    getChildren: async (dir: string) => Object.keys(files).map(name => posix.join(dir, name)),
    readJSON: async (path: string) => files[posix.basename(path)],
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  sqlite.close();
});

it("imports JSON before older preference maps, preserving empty lists and preferring the INSPIRE cache", async () => {
  files["1.json"] = { references: { positions: {}, timestamp: 1700 } };
  files["identifiers.json"] = { "doi:10.1234/a:b": { recid: "1", timestamp: 1800 } };
  prefs.inspireCache = { 1: { references: { 2: 5 }, citations: { 3: 7 } } };
  prefs.localRelationCache = {
    1: { hasFetchedRelations: true, citations: { 3: 8 } },
    4: { hasFetchedRelations: true, references: { 5: 9 } },
    6: { hasFetchedRelations: false, references: { 7: 10 } },
  };
  await withRelationDatabase([], async db => {
    expect(await db.list("1", "references")).toEqual({ timestamp: 1700, positions: new Map() });
    expect(await db.list("1", "citations")).toEqual({ timestamp: 0, positions: new Map([["3", 7]]) });
    expect(await db.list("4", "references")).toEqual({ timestamp: 0, positions: new Map([["5", 9]]) });
    expect(await db.list("6", "references")).toBeUndefined();
    expect(await db.identifier("doi", "10.1234/a:b")).toEqual({ recid: "1", timestamp: 1800 });
  });
  expect(sqlite.query("PRAGMA user_version")).toEqual([{ user_version: 1 }]);
});

it("reads external edits on reopen without restoring deleted records from JSON or preferences", async () => {
  files["1.json"] = { references: { positions: { 2: 3 }, timestamp: 100 } };
  prefs.inspireCache = { 1: { citations: { 3: 4 } } };
  await withRelationDatabase([], db => db.saveIdentifier("arxiv", "1207.7214", "2", 200));
  sqlite.query("UPDATE relations SET position = 12 WHERE related_recid = 2");
  sqlite.query("DELETE FROM relation_lists WHERE kind = 'citations'");
  sqlite.query("UPDATE identifiers SET recid = 9");
  await withRelationDatabase([], async db => {
    expect((await db.list("1", "references"))?.positions.get("2")).toBe(12);
    expect(await db.list("1", "citations")).toBeUndefined();
    expect(await db.identifier("arxiv", "1207.7214")).toEqual({ recid: "9", timestamp: 200 });
  });
});

it("timestamps each side independently, including replacements that remove all edges", async () => {
  const clock = vi.spyOn(Date, "now").mockReturnValue(1000);
  await withRelationDatabase([], async db => {
    await db.replaceList("1", "references", new Map([["2", 3]]));
    clock.mockReturnValue(2000);
    await db.replaceList("1", "citations", new Map([["3", 4]]));
    clock.mockReturnValue(3000);
    await db.replaceList("1", "references", new Map());
  });
  await withRelationDatabase([], async db => {
    expect(await db.list("1", "references")).toEqual({ timestamp: 3000, positions: new Map() });
    expect(await db.list("1", "citations")).toEqual({ timestamp: 2000, positions: new Map([["3", 4]]) });
    expect(await db.list("2", "references")).toBeUndefined();
  });
});

it("batches more than 999 parameters and rolls back all batches when the last insert fails", async () => {
  const clock = vi.spyOn(Date, "now").mockReturnValue(1000);
  const positions = new Map<string, number>();
  for (let i = 1; i <= 1000; i++) positions.set(String(i), i + 1);
  const open = vi.spyOn(sqlite.Sqlite, "openConnection");
  await withRelationDatabase([], async db => {
    const opened = open.mock.results[0];
    if (opened.type !== "return") throw new Error("Expected a database connection");
    const execute = vi.spyOn(await opened.value, "execute");
    await db.replaceList("42", "citations", positions);
    for (const [, params] of execute.mock.calls) expect(params?.length ?? 0).toBeLessThanOrEqual(999);
    clock.mockReturnValue(2000);
    const invalid = new Map(positions).set("1", 99).set("1001", 0);
    await expect(db.replaceList("42", "citations", invalid)).rejects.toThrow(/constraint/i);
  });
  await withRelationDatabase([], async db => {
    expect(await db.list("42", "citations")).toEqual({ timestamp: 1000, positions });
  });
});

it("refuses an unknown schema version without changing the file or running the update", async () => {
  sqlite.query("PRAGMA user_version = 77");
  sqlite.query("CREATE TABLE future_data (value TEXT)");
  sqlite.query("INSERT INTO future_data VALUES ('keep')");
  const update = vi.fn();
  await expect(withRelationDatabase([], update)).rejects.toThrow(/version 77/);
  expect(update).not.toHaveBeenCalled();
  expect(sqlite.query("PRAGMA user_version")).toEqual([{ user_version: 77 }]);
  expect(sqlite.query("SELECT name FROM sqlite_master WHERE type='table'")).toEqual([{ name: "future_data" }]);
  expect(sqlite.query("SELECT * FROM future_data")).toEqual([{ value: "keep" }]);
});
