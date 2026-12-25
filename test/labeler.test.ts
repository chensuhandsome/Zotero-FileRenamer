import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createTestSqlite } from "./sqlite";

let labels: typeof import("../src/modules/labeler");
let database: ReturnType<typeof createTestSqlite>;
let view: Zotero.Item[];
let prefs: Record<string, unknown>;
const request = vi.fn();
const manual = { silent: true, includeUnlabeled: true };
let nextID = 0;

function paper(title: string, recid = "", extra = "", libraryID = 1) {
  const fields: Record<string, string> = { title, archiveLocation: recid, extra };
  const item = {
    id: ++nextID, libraryID, isRegularItem: () => true,
    getField: (key: string) => fields[key] ?? "",
    setField: (key: string, value: string) => { fields[key] = value; },
    saveTx: vi.fn().mockResolvedValue(true),
  } as unknown as Zotero.Item;
  view.push(item);
  return item;
}

function result(...hits: unknown[]) {
  return { status: 200, responseText: JSON.stringify({ hits: { hits, total: hits.length } }) };
}

function bibliography(id: number, ...records: number[]) {
  const references = records.map(n => n ? { record: { $ref: `/literature/${n}` } } : {});
  return result({ id, metadata: { references } });
}

beforeEach(async () => {
  vi.resetModules();
  vi.useFakeTimers();
  view = [];
  prefs = {};
  database = createTestSqlite();
  request.mockReset();
  vi.stubGlobal("Zotero", {
    debug: vi.fn(), logError: vi.fn(), DataDirectory: { dir: "data" },
    Prefs: { get: (key: string) => prefs[key.split(".").pop()!] },
    HTTP: { request }, DB: { Sqlite: database.Sqlite },
  });
  vi.stubGlobal("ZoteroPane", { getSortedItems: () => view });
  vi.stubGlobal("PathUtils", { join: (...parts: string[]) => parts.join("/") });
  vi.stubGlobal("IOUtils", {
    makeDirectory: vi.fn(),
    getChildren: async () => [],
  });
  labels = await import("../src/modules/labeler");
});

afterEach(() => {
  database.close();
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("supports immediate manual refresh with a zero minimum and updates only selected labels", async () => {
  const root = paper("[A1] Root", "1");
  const selected = paper("Target", "2", "Notes");
  const other = paper("Not selected", "3");
  prefs.minimumUpdateIntervalHours = 0;
  prefs.localRelationCache = JSON.stringify({ 1: { hasFetchedRelations: true, citations: { 2: 97 } } });
  request.mockResolvedValueOnce(bibliography(1, 0, 2, 3)).mockResolvedValueOnce(result());
  await labels.numberFromBasics([selected], manual);
  expect(selected.getField("title")).toBe("[A1-2] Target");
  expect(selected.getField("extra")).toBe("Notes\nFileRenamerDerived: A1-2\nFileRenamerBase: Target");
  expect(request).toHaveBeenCalledTimes(2);
  request.mockResolvedValueOnce(bibliography(1, 3)).mockResolvedValueOnce(result({ id: 2 }));
  await labels.numberFromBasics([selected], manual);
  expect(selected.getField("title")).toBe("[A1-C1] Target");
  expect(root.saveTx).not.toHaveBeenCalled();
  expect(other.saveTx).not.toHaveBeenCalled();
  expect(request).toHaveBeenCalledTimes(4);
  expect(database.query("SELECT position FROM relations WHERE kind = 'citations' AND related_recid = 2"))
    .toEqual([{ position: 1 }]);
});

it("removes the last derived label including out-of-view labels but preserves basic papers", async () => {
  const root = paper("[A1] One", "1");
  const target = paper("[A1-2] Body", "2", "FileRenamer: A1-2\nFileRenamerBase: Body");
  const other = paper("[A1-C2][B2-4] Elsewhere", "3", "FileRenamer: A1-C2, B2-4");
  request.mockResolvedValueOnce(bibliography(1)).mockResolvedValueOnce(result());
  await labels.numberFromBasics(view, manual);
  expect(target.getField("title")).toBe("Body");
  expect(target.getField("extra")).toBe("FileRenamerBase: Body");
  expect(other.getField("title")).toBe("Elsewhere");
  expect(root.getField("extra")).toContain("FileRenamerBasic: A1");
});

it("reads external edits during the interval and fetches again exactly at the boundary", async () => {
  prefs.minimumUpdateIntervalHours = 2;
  paper("[A1] Root", "1");
  const target = paper("Target", "2");
  request.mockResolvedValueOnce(bibliography(1, 2)).mockResolvedValueOnce(result());
  await labels.numberFromBasics([target], manual);
  expect(target.getField("title")).toBe("[A1-1] Target");
  const timestamps = database.query("SELECT * FROM relation_lists");

  database.query("UPDATE relations SET position = 7 WHERE related_recid = 2");
  vi.setSystemTime(Date.now() + 2 * 3600000 - 1);
  await labels.numberFromBasics([target], manual);
  expect(target.getField("title")).toBe("[A1-7] Target");
  database.query("DELETE FROM relations WHERE related_recid = 2");
  await labels.numberFromBasics([target], manual);
  expect(target.getField("title")).toBe("Target");
  expect(target.getField("extra")).toBe("FileRenamerBase: Target");
  expect(database.query("SELECT * FROM relation_lists")).toEqual(timestamps);
  expect(request).toHaveBeenCalledTimes(2);

  vi.setSystemTime(Date.now() + 1);
  request.mockResolvedValueOnce(bibliography(1)).mockResolvedValueOnce(result({ id: 2 }));
  await labels.numberFromBasics([target], manual);
  expect(request).toHaveBeenCalledTimes(4);
  expect(target.getField("title")).toBe("[A1-C1] Target");
});

it("checks the default 24-hour interval separately for each paper and identifier", async () => {
  paper("[A1] First", "", "arXiv:1207.7214");
  const target = paper("Target", "2");
  request.mockResolvedValueOnce(result({ metadata: { control_number: 1, arxiv_eprints: [{ value: "1207.7214" }] } }))
    .mockResolvedValueOnce(bibliography(1, 2)).mockResolvedValueOnce(result());
  await labels.numberFromBasics([target], manual);
  vi.setSystemTime(Date.now() + 23 * 3600000);
  paper("[A2] Second", "3");
  request.mockResolvedValueOnce(bibliography(3)).mockResolvedValueOnce(result({ id: 2 }));
  await labels.numberFromBasics([target], manual);
  expect(target.getField("title")).toBe("[A1-1][A2-C1] Target");
  expect(request).toHaveBeenCalledTimes(5);
  vi.setSystemTime(Date.now() + 3600000);
  request.mockResolvedValueOnce(result({ metadata: { control_number: 1, arxiv_eprints: [{ value: "1207.7214" }] } }))
    .mockResolvedValueOnce(bibliography(1)).mockResolvedValueOnce(result());
  await labels.numberFromBasics([target], manual);
  expect(target.getField("title")).toBe("[A2-C1] Target");
  expect(request).toHaveBeenCalledTimes(8);
});

it("drops orphaned derived labels even after clearing the last root, with no lookup", async () => {
  const root = paper("[A1] Root", "1", "FileRenamerBasic: A1\nFileRenamerBase: Root");
  const first = paper("[A1-2][+1] Edited", "", "Notes\nFileRenamer: A1-2, A2-C3\nFileRenamerBase: Original");
  const second = paper("[A1-C2] Keep", "3", "FileRenamerDerived: A1-C2");
  await labels.clearLabels([root]);
  await labels.numberFromBasics([first], manual);
  expect(first.getField("title")).toBe("Edited");
  expect(first.getField("extra")).toBe("Notes\nFileRenamerBase: Edited");
  await labels.reconcileLabelsOnItems([first]);
  await labels.numberFromBasics([first], manual);
  expect(first.saveTx).toHaveBeenCalledTimes(1);
  expect(second.saveTx).not.toHaveBeenCalled();
  expect(request).not.toHaveBeenCalled();
});

it("keeps basic and derived metadata independent across Mark, Update, and Clear", async () => {
  const root = paper("[A1] Root", "1");
  const target = paper("[A1-C4] Body", "2", "Note\nFileRenamer: A1-C4");
  await labels.markAsBasic([target]);
  expect(target.getField("extra")).toBe(
    "Note\nFileRenamerBasic: A2\nFileRenamerDerived: A1-C4\nFileRenamerBase: Body",
  );
  await labels.clearLabels([root]);
  request.mockResolvedValueOnce(bibliography(2)).mockResolvedValueOnce(result());
  await labels.numberFromBasics([target], manual);
  expect(target.getField("title")).toBe("[A2] Body");
  expect(target.getField("extra")).toBe("Note\nFileRenamerBasic: A2\nFileRenamerBase: Body");
  await labels.clearLabels([target]);
  expect(target.getField("title")).toBe("Body");
  expect(target.getField("extra")).toBe("Note\nFileRenamerBase: Body");
});

it("prefers split fields over legacy data and never adopts a stale displayed derived label", async () => {
  const mixed = paper("[A3][A1-2] Body", "1", "FileRenamer: A3, A1-2\nFileRenamerBasic: A3");
  const cleared = paper("[A1-2] Old", "2", "FileRenamerBase: Old");
  expect(labels.getLabelsFromItem(mixed)).toEqual(["A3"]);
  expect(labels.getLabelsFromItem(cleared)).toEqual([]);
  await labels.reconcileLabelsOnItems([mixed, cleared]);
  expect(mixed.getField("title")).toBe("[A3] Body");
  expect(cleared.getField("title")).toBe("Old");
});

it("keeps the failed side's timestamp and labels while replacing the successful side", async () => {
  paper("[A1] Root", "1");
  const target = paper("Body", "2");
  request.mockResolvedValueOnce(bibliography(1, 2)).mockResolvedValueOnce(result({ id: 2 }));
  await labels.numberFromBasics([target], manual);
  const savedCitations = () => database.query("SELECT * FROM relation_lists WHERE kind = 'citations'");
  const old = savedCitations();
  vi.setSystemTime(Date.now() + 8 * 86400000);
  request.mockResolvedValueOnce(bibliography(1, 0, 2)).mockRejectedValueOnce(new Error("timeout"));
  await labels.numberFromBasics([target], manual);
  expect(savedCitations()).toEqual(old);
  expect(target.getField("title")).toBe("[A1-2][A1-C1] Body");
  request.mockResolvedValueOnce(result());
  await labels.numberFromBasics([target], manual);
  expect(target.getField("title")).toBe("[A1-2] Body");
  expect(request).toHaveBeenCalledTimes(5);
});

it("still fetches citations on a transient bibliography error, but protects data for missing roots", async () => {
  paper("[A1] Root", "1");
  const target = paper("[A1-4] Body", "2", "FileRenamer: A1-4");
  request.mockRejectedValueOnce(new Error("timeout")).mockResolvedValueOnce(result({ id: 2 }));
  await labels.numberFromBasics([target], manual);
  expect(target.getField("title")).toBe("[A1-4][A1-C1] Body");
  const saved = database.query("SELECT * FROM relations");
  vi.setSystemTime(Date.now() + 86400000);
  request.mockResolvedValue(result());
  await labels.numberFromBasics([target], manual);
  expect(target.getField("title")).toBe("[A1-4][A1-C1] Body");
  expect(database.query("SELECT * FROM relations")).toEqual(saved);
});

it("resolves arXiv and DOI without editing bibliographic fields, then reuses them offline", async () => {
  const root = paper("[R1] Root", "", "arXiv:hep-th/9711200v2");
  const target = paper("Body");
  target.setField("DOI", "10.1234/target");
  request.mockResolvedValueOnce(result({ metadata: { control_number: 1, arxiv_eprints: [{ value: "hep-th/9711200" }] } }))
    .mockResolvedValueOnce(result({ metadata: { control_number: 2, dois: [{ value: "10.1234/target" }] } }))
    .mockResolvedValueOnce(bibliography(1, 2)).mockResolvedValueOnce(result());
  await labels.numberFromBasics([target], manual);
  expect(root.getField("extra")).toBe("arXiv:hep-th/9711200v2");
  expect(target.getField("archiveLocation")).toBe("");
  expect(target.getField("title")).toBe("[R1-1] Body");
  await labels.clearLabels([target]);
  prefs.offlineMode = true;
  await labels.numberFromBasics([target], manual);
  expect(target.getField("title")).toBe("[R1-1] Body");
  expect(request).toHaveBeenCalledTimes(4);
});

it("never persists an offline miss or a network failure as an empty relation set", async () => {
  prefs.offlineMode = true;
  prefs.inspireCache = JSON.stringify({ 1: { references: { 2: 13 } } });
  paper("[A1] Old", "1");
  paper("[A2] Missing", "8");
  const target = paper("Body", "2");
  await labels.numberFromBasics([target], manual);
  expect(target.getField("title")).toBe("[A1-13] Body");
  expect(request).not.toHaveBeenCalled();
  prefs.offlineMode = false;
  request.mockRejectedValue(new Error("Network down"));
  await labels.numberFromBasics([target], manual);
  expect(database.query("SELECT * FROM relation_lists WHERE root_recid = 8")).toEqual([]);
  request.mockResolvedValueOnce(bibliography(1)).mockResolvedValueOnce(result())
    .mockResolvedValueOnce(bibliography(8, 2)).mockResolvedValueOnce(result());
  await labels.numberFromBasics([target], manual);
  expect(target.getField("title")).toBe("[A2-1] Body");
});

it("keeps title edits and ordinary brackets through Mark, Clear and a second Mark", async () => {
  const item = paper("[Review] First", "1", "Keep me");
  await labels.markAsBasic([item]);
  item.setField("title", "[A1] [Review] Edited");
  await labels.reconcileLabelsOnItems([item]);
  expect(item.getField("extra")).toContain("FileRenamerBase: [Review] Edited");
  await labels.clearLabels([item]);
  expect(item.getField("title")).toBe("[Review] Edited");
  item.setField("title", "Edited again");
  await labels.markAsBasic([item]);
  expect(item.getField("title")).toBe("[A1] Edited again");
  expect(item.getField("extra")).toBe("Keep me\nFileRenamerBasic: A1\nFileRenamerBase: Edited again");
  expect(request).not.toHaveBeenCalled();
});

it("does not reinstate a label cleared while a refresh is running", async () => {
  paper("[A1] One", "1");
  const target = paper("[A1-1] Target", "2", "FileRenamer: A1-1");
  request.mockImplementationOnce(async () => {
    await labels.clearLabels([target]);
    return bibliography(1, 2);
  }).mockResolvedValueOnce(result());
  await labels.numberFromBasics([target], manual);
  expect(target.getField("title")).toBe("Target");
});

it("keeps collections with colliding basic labels from overwriting each other", async () => {
  paper("[R1] First", "1");
  paper("[R1] Second", "3");
  const item = paper("[R1-C1] Match", "2", "FileRenamer: R1-C1");
  await labels.numberFromBasics([item], manual);
  expect(request).not.toHaveBeenCalled();
  expect(item.getField("title")).toBe("[R1-C1] Match");
});

it("keeps all labels in Extra when the displayed prefix is truncated", async () => {
  prefs.maxLabelsShown = 1;
  paper("[B2] Root", "1");
  paper("[B10] Root", "3");
  const target = paper("Target", "2", "First line\n\nSecond line");
  const invalid = paper("[B2-C1] Manual", "4");
  request.mockResolvedValueOnce(bibliography(1, 2, 4)).mockResolvedValueOnce(result())
    .mockResolvedValueOnce(bibliography(3)).mockResolvedValueOnce(result({ id: 2 }));
  await labels.numberFromBasics([target, invalid], manual);
  expect(target.getField("title")).toBe("[B2-1][+1] Target");
  expect(target.getField("extra")).toContain("First line\n\nSecond line\nFileRenamerDerived: B2-1, B10-C1");
  expect(invalid.saveTx).not.toHaveBeenCalled();
});

it("registers exactly Update, Mark and Clear, using the selection at command time", async () => {
  const { registerMenu, unregisterMenu } = await import("../src/modules/menu");
  const buttons = new Map<string, () => Promise<void>>();
  const doc = {
    getElementById: (id: string) => id === "zotero-itemmenu" ? { appendChild: vi.fn() } : null,
    createXULElement: () => {
      let label = "";
      return {
        appendChild: vi.fn(), removeAttribute: vi.fn(),
        setAttribute: (attr: string, value: string) => { if (attr === "label") label = value; },
        addEventListener: (_: string, command: () => Promise<void>) => buttons.set(label, command),
      };
    },
  };
  const win = { document: doc } as unknown as Window;
  Object.assign(Zotero, {
    ProgressWindow: class {
      changeHeadline() {}
      addLines() {}
      show() {}
      startCloseTimer() {}
    },
  });
  const root = paper("Root", "1");
  const target = paper("Selected", "2");
  const other = paper("Unselected", "3");
  let selection = [root];
  ZoteroPane.getSelectedItems = () => selection;
  registerMenu(win);
  expect([...buttons.keys()]).toEqual(["Update", "Mark", "Clear"]);
  await buttons.get("Mark")!();
  expect(root.getField("title")).toBe("[A1] Root");
  selection = [target];
  request.mockResolvedValueOnce(bibliography(1, 2, 3)).mockResolvedValueOnce(result());
  await buttons.get("Update")!();
  expect(target.getField("title")).toBe("[A1-1] Selected");
  await buttons.get("Clear")!();
  expect(target.getField("title")).toBe("Selected");
  expect(other.saveTx).not.toHaveBeenCalled();
  expect(root.saveTx).toHaveBeenCalledTimes(1);
  expect(request).toHaveBeenCalledTimes(2);
  unregisterMenu(win);
});

it("runs no database task at startup, after item changes, on Mark/Clear, or after the interval", async () => {
  const item = paper("Paper", "1");
  const hooks = await import("../src/hooks");
  const win = { document: { getElementById: () => null } };
  const open = vi.spyOn(database.Sqlite, "openConnection");
  const registerObserver = vi.fn();
  vi.stubGlobal("addon", { data: { alive: true } });
  vi.stubGlobal("rootURI", "file:///test/");
  Object.assign(Zotero, {
    PreferencePanes: { register: vi.fn() },
    Notifier: { registerObserver, unregisterObserver: vi.fn() },
    getMainWindow: () => win,
    Items: { get: () => [item] },
  });
  await hooks.onStartup();
  await labels.markAsBasic([item]);
  labels.consumeInternalLabelUpdate(item.id);
  item.setField("title", "[A1] Edited");
  await registerObserver.mock.calls[0][0].notify("modify", "item", [item.id]);
  await vi.advanceTimersByTimeAsync(48 * 3600000);
  expect(item.getField("extra")).toContain("FileRenamerBase: Edited");
  await labels.clearLabels([item]);
  hooks.onShutdown();
  expect(open).not.toHaveBeenCalled();
  expect(request).not.toHaveBeenCalled();
});
