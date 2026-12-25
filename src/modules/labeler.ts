/**
 * Core labeling logic for Zotero FileRenamer.
 */
import { fetchBaseItemData, resolveItemRecids, type BaseItemData } from "./inspireApi";
import { deriveRecidFromItem, externalIdentifiers } from "./inspireIdentifiers";
import { withRelationDatabase, type RelationDatabase } from "./relationDatabase";
import { showCornerNotification } from "./notifications";
import { Settings } from "./settings";

const ADDON_NAME = "FileRenamer";

const ANY_PREFIX_REGEX = /^(?:\[[^\]\s]+\]\s*)+/;
const LEGACY_LABEL_PREFIX = "FileRenamer:";
const BASIC_LABEL_PREFIX = "FileRenamerBasic:";
const DERIVED_LABEL_PREFIX = "FileRenamerDerived:";
const BASE_TITLE_LINE_PREFIX = "FileRenamerBase:";
const INTERNAL_UPDATE_TTL_MS = 1500;
const internalUpdateCounts = new Map<number, number>();
const LEGAL_BASIC_LABEL_REGEX = /^(?:[A-Za-z]+)?\d+$/;
const LEGAL_DERIVED_LABEL_REGEX = /^(?:[A-Za-z]+)?\d+-(?:\d+|C\d+)$/;

type NumberFromBasicsOptions = {
  includeUnlabeled?: boolean;
  silent?: boolean;
  scope?: Zotero.Item[];
};

export function getLabelUpdateMode(
  title: string,
  extra: string,
): "managed" | "manual-basic" | "invalid-prefix" | "unlabeled" {
  if (extractLabelsFromExtra(extra)) return "managed";

  if (extractBaseTitleFromExtra(extra) !== null && normalizeLabels(extractLabelsFromTitle(title)).length > 0) {
    return "managed";
  }

  if (extractManualBasicLabelsFromTitle(title).length === 1) {
    return "manual-basic";
  }

  if (hasAnyLeadingBracketPrefix(title)) {
    return "invalid-prefix";
  }

  return "unlabeled";
}

function decrementInternalUpdateCount(itemID: number): void {
  const count = internalUpdateCounts.get(itemID) ?? 0;
  if (count <= 1) {
    internalUpdateCounts.delete(itemID);
    return;
  }
  internalUpdateCounts.set(itemID, count - 1);
}

function trackInternalItemSave(itemID: number): void {
  internalUpdateCounts.set(itemID, (internalUpdateCounts.get(itemID) ?? 0) + 1);
  setTimeout(() => {
    decrementInternalUpdateCount(itemID);
  }, INTERNAL_UPDATE_TTL_MS);
}

function getItemID(item: Zotero.Item): number | undefined {
  const itemID = (item as Zotero.Item & { id?: number }).id;
  return typeof itemID === "number" ? itemID : undefined;
}

async function saveItemWithInternalGuard(item: Zotero.Item): Promise<void> {
  const itemID = getItemID(item);
  if (itemID === undefined) {
    await item.saveTx();
    return;
  }

  trackInternalItemSave(itemID);
  try {
    await item.saveTx();
  } catch (err) {
    decrementInternalUpdateCount(itemID);
    throw err;
  }
}

export function consumeInternalLabelUpdate(itemID: number): boolean {
  const count = internalUpdateCounts.get(itemID) ?? 0;
  if (count === 0) {
    return false;
  }

  decrementInternalUpdateCount(itemID);
  return true;
}

function compareTokens(t1: string, t2: string): number {
  const isNum1 = /^\d+$/.test(t1);
  const isNum2 = /^\d+$/.test(t2);

  const getRank = (c: string) =>
    /^\d+$/.test(c) ? 1 : /^[a-zA-Z]$/.test(c) ? 2 : c === "-" ? 3 : 4;

  const rank1 = getRank(t1);
  const rank2 = getRank(t2);

  if (rank1 !== rank2) return rank1 - rank2;
  if (isNum1 && isNum2) return parseInt(t1, 10) - parseInt(t2, 10);

  return t1.localeCompare(t2);
}

function compareAlphaNumericLabel(a: string, b: string): number {
  const tokensA = a.match(/\d+|[^0-9]/g) || [];
  const tokensB = b.match(/\d+|[^0-9]/g) || [];

  const len = Math.min(tokensA.length, tokensB.length);
  for (let i = 0; i < len; i++) {
    const cmp = compareTokens(tokensA[i], tokensB[i]);
    if (cmp !== 0) return cmp;
  }

  return tokensA.length - tokensB.length;
}

function parseDerivedSegment(segment: string): {
  isCitation: boolean;
  index: number | null;
  raw: string;
} {
  if (/^C\d+$/.test(segment)) {
    return {
      isCitation: true,
      index: parseInt(segment.slice(1), 10),
      raw: segment,
    };
  }

  if (/^\d+$/.test(segment)) {
    return {
      isCitation: false,
      index: parseInt(segment, 10),
      raw: segment,
    };
  }

  return {
    isCitation: segment.startsWith("C"),
    index: null,
    raw: segment,
  };
}

function compareDerivedLabels(a: string, b: string): number {
  const partsA = a.split("-");
  const partsB = b.split("-");

  const baseCmp = compareAlphaNumericLabel(partsA[0], partsB[0]);
  if (baseCmp !== 0) return baseCmp;

  const depthCmp = (partsA.length - 1) - (partsB.length - 1);
  if (depthCmp !== 0) return depthCmp;

  const len = Math.min(partsA.length, partsB.length);
  for (let i = 1; i < len; i++) {
    const segA = parseDerivedSegment(partsA[i]);
    const segB = parseDerivedSegment(partsB[i]);

    if (segA.isCitation !== segB.isCitation) {
      return segA.isCitation ? 1 : -1;
    }

    if (segA.index !== null && segB.index !== null && segA.index !== segB.index) {
      return segA.index - segB.index;
    }

    const rawCmp = compareAlphaNumericLabel(segA.raw, segB.raw);
    if (rawCmp !== 0) return rawCmp;
  }

  return partsA.length - partsB.length;
}

export function sortLabels(labels: string[]): string[] {
  return labels.sort(compareDerivedLabels);
}

function isDisplayLabel(label: string): boolean {
  return (
    isTruncationLabel(label) ||
    LEGAL_BASIC_LABEL_REGEX.test(label) ||
    LEGAL_DERIVED_LABEL_REGEX.test(label)
  );
}

function parseTitlePrefix(title: string): {
  labels: string[];
  restStart: number;
} {
  const labels: string[] = [];
  let cursor = 0;
  let consumedAny = false;

  while (cursor < title.length) {
    if (consumedAny) {
      while (cursor < title.length && /\s/.test(title[cursor])) {
        cursor++;
      }
    }

    if (title[cursor] !== "[") {
      break;
    }

    const closeBracket = title.indexOf("]", cursor + 1);
    if (closeBracket === -1) {
      break;
    }

    const rawLabel = title.slice(cursor + 1, closeBracket).trim();
    if (!isDisplayLabel(rawLabel)) {
      break;
    }

    labels.push(rawLabel);
    cursor = closeBracket + 1;
    consumedAny = true;
  }

  return {
    labels,
    restStart: consumedAny ? cursor : 0,
  };
}

function extractManualBasicLabelsFromTitle(title: string): string[] {
  const { labels } = parseTitlePrefix(title);
  return labels.length === 1 && isBaseLabel(labels[0]) ? labels : [];
}

export function extractLabelsFromTitle(title: string): string[] {
  return parseTitlePrefix(title).labels;
}

export function stripLabel(title: string): string {
  const { labels, restStart } = parseTitlePrefix(title);
  if (labels.length === 0) {
    return title.trim();
  }
  return title.slice(restStart).trim();
}

function hasAnyLeadingBracketPrefix(title: string): boolean {
  return ANY_PREFIX_REGEX.test(title);
}

function isTruncationLabel(label: string): boolean {
  return /^\+\d+$/.test(label);
}

function isSupportedLabelDepth(label: string): boolean {
  return label.split("-").length <= 2;
}

function isBaseLabel(label: string): boolean {
  return LEGAL_BASIC_LABEL_REGEX.test(label);
}

function isDerivedLabel(label: string): boolean {
  return LEGAL_DERIVED_LABEL_REGEX.test(label);
}

interface ItemLabels {
  basic: string[];
  derived: string[];
}

function splitLabels(labels: string[]): ItemLabels {
  const normalized = normalizeLabels(labels);
  return { basic: normalized.filter(isBaseLabel), derived: normalized.filter(isDerivedLabel) };
}

function extractLabelsFromExtra(extra: string): ItemLabels | undefined {
  const basic = extra.match(/^FileRenamerBasic:(.*)$/m);
  const derived = extra.match(/^FileRenamerDerived:(.*)$/m);
  if (basic || derived) {
    return {
      basic: splitLabels((basic?.[1] ?? "").split(",")).basic,
      derived: splitLabels((derived?.[1] ?? "").split(",")).derived,
    };
  }
  // Read mixed pre-1.3 metadata until this item is next written.
  const legacy = extra.match(/^FileRenamer:(.*)$/m);
  return legacy ? splitLabels(legacy[1].split(",")) : undefined;
}

function extractBaseTitleFromExtra(extra: string): string | null {
  const match = extra.match(/^FileRenamerBase:(.*)$/m);
  if (!match) {
    return null;
  }
  return match[1].trimStart();
}

function splitManagedExtra(extra: string): {
  otherLines: string[];
  baseTitle: string | null;
} {
  const otherLines: string[] = [];
  let baseTitle: string | null = null;

  for (const line of extra.split(/\r?\n/)) {
    if (line.startsWith(LEGACY_LABEL_PREFIX) || line.startsWith(BASIC_LABEL_PREFIX)
      || line.startsWith(DERIVED_LABEL_PREFIX)) {
      continue;
    }
    if (line.startsWith(BASE_TITLE_LINE_PREFIX)) {
      baseTitle = line.slice(BASE_TITLE_LINE_PREFIX.length).trimStart();
      continue;
    }
    otherLines.push(line);
  }

  while (otherLines.length && !otherLines[otherLines.length - 1].trim()) otherLines.pop();
  return { otherLines, baseTitle };
}

function buildManagedExtra(
  otherLines: string[],
  labels: string[],
  baseTitle: string | null,
): string {
  const lines = [...otherLines];
  const { basic, derived } = splitLabels(labels);
  if (basic.length) lines.push(`${BASIC_LABEL_PREFIX} ${basic.join(", ")}`);
  if (derived.length) lines.push(`${DERIVED_LABEL_PREFIX} ${derived.join(", ")}`);
  if (baseTitle !== null) {
    lines.push(baseTitle ? `${BASE_TITLE_LINE_PREFIX} ${baseTitle}` : BASE_TITLE_LINE_PREFIX);
  }

  return lines.join("\n").trim();
}

export function normalizeLabels(labels: string[]): string[] {
  const cleaned: string[] = [];
  const seen = new Set<string>();

  for (const rawLabel of labels) {
    const label = rawLabel.trim();
    if (!label || isTruncationLabel(label) || !isSupportedLabelDepth(label)) {
      continue;
    }
    if (seen.has(label)) continue;
    seen.add(label);
    cleaned.push(label);
  }

  const bases = cleaned.filter(isBaseLabel);
  const derived = cleaned.filter(isDerivedLabel);
  return [...bases, ...sortLabels(derived)];
}

function formatLabelsForDisplay(labels: string[]): string[] {
  const finalLabels = normalizeLabels(labels);
  const maxShown = Settings.maxLabelsShown;

  if (finalLabels.length <= maxShown) {
    return finalLabels;
  }

  return [
    ...finalLabels.slice(0, maxShown),
    `+${finalLabels.length - maxShown}`,
  ];
}

function buildLabelPrefix(labels: string[]): string {
  const visibleLabels = formatLabelsForDisplay(labels);
  if (visibleLabels.length === 0) return "";
  return visibleLabels.map(label => `[${label}]`).join("") + " ";
}

export function generateBasicLabel(index: number, prefix?: string): string {
  const p = prefix ?? Settings.basicLabelPrefix;
  return `${p}${index + 1}`;
}

export function getBasicIndexForPrefix(label: string, prefix: string): number | null {
  const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = label.match(new RegExp(`^${escapedPrefix}(\\d+)$`));
  if (!match) return null;
  return parseInt(match[1], 10);
}

export function hasBasicLabel(labels: string[]): boolean {
  return normalizeLabels(labels).some(isBaseLabel);
}

export function hasDerivedLabel(labels: string[]): boolean {
  return normalizeLabels(labels).some(isDerivedLabel);
}

export function getItemsInCurrentView(): Zotero.Item[] {
  try {
    const items = ZoteroPane.getSortedItems();
    if (Array.isArray(items) && items.length > 0) {
      return items.filter(item => item?.isRegularItem?.());
    }
  } catch (err) {
    Zotero.logError(`[FileRenamer] getItemsInCurrentView scan error: ${err}`);
  }

  return [];
}

// Zotero 10 removed the singular selection getters; Zotero 7-9 may lack the plural ones.
function getSelectedCollections(): any[] {
  if (typeof ZoteroPane.getSelectedCollections === "function") {
    return ZoteroPane.getSelectedCollections() ?? [];
  }
  const collection = ZoteroPane.getSelectedCollection();
  return collection ? [collection] : [];
}

function getSelectedLibraryIDs(): number[] {
  if (typeof ZoteroPane.getSelectedLibraryIDs === "function") {
    return ZoteroPane.getSelectedLibraryIDs() ?? [];
  }
  const libraryID = ZoteroPane.getSelectedLibraryID();
  return typeof libraryID === "number" ? [libraryID] : [];
}

async function getCurrentScopeItems(): Promise<Zotero.Item[]> {
  const itemsInView = getItemsInCurrentView();
  if (itemsInView.length > 0) {
    Zotero.debug(`[FileRenamer] getCurrentScopeItems: using ${itemsInView.length} item(s) from current view`);
    return itemsInView;
  }

  const itemsToScan: Zotero.Item[] = [];
  const seenItemIDs = new Set<number>();
  const addItems = (items: Zotero.Item[]) => {
    for (const item of items) {
      const itemID = item ? getItemID(item) : undefined;
      if (itemID !== undefined) {
        if (seenItemIDs.has(itemID)) continue;
        seenItemIDs.add(itemID);
      }
      itemsToScan.push(item);
    }
  };

  try {
    const collections = getSelectedCollections();
    Zotero.debug(`[FileRenamer] getCurrentScopeItems: ${collections.length} selected collection(s)`);

    if (collections.length > 0) {
      for (const collection of collections) {
        const children = collection.getChildItems(false);
        if (!Array.isArray(children) || children.length === 0) continue;
        addItems(
          typeof children[0] === "number"
            ? Zotero.Items.get(children as number[])
            : (children as Zotero.Item[]),
        );
      }
    } else {
      const libraryIDs = getSelectedLibraryIDs();
      Zotero.debug(`[FileRenamer] getCurrentScopeItems: no collection, using libraryIDs = ${libraryIDs.join(", ")}`);
      for (const libraryID of libraryIDs) {
        addItems(await Zotero.Items.getAll(libraryID));
      }
    }
  } catch (err) {
    Zotero.logError(`[FileRenamer] getCurrentScopeItems scan error: ${err}`);
  }

  return itemsToScan.filter(item => item?.isRegularItem?.());
}

function itemLabels(item: Zotero.Item): ItemLabels {
  const extra = String(item.getField("extra") || "");
  const stored = extractLabelsFromExtra(extra);
  if (stored) return stored;
  // The display may still contain an old derived prefix or a [+N] summary.
  // Only a single hand-written basic label can establish a new root.
  const title = String(item.getField("title") || "");
  return { basic: extractManualBasicLabelsFromTitle(title), derived: [] };
}

export function getLabelsFromItem(item: Zotero.Item): string[] {
  const { basic, derived } = itemLabels(item);
  return [...basic, ...derived];
}

export function shouldUpdateItemLabels(item: Zotero.Item): boolean {
  if (!item?.isRegularItem()) {
    return false;
  }

  const title = (item.getField("title") as string) || "";
  const extra = (item.getField("extra") as string) || "";
  const mode = getLabelUpdateMode(title, extra);
  return mode === "managed" || mode === "manual-basic";
}

export function filterItemsEligibleForLabelUpdate(items: Zotero.Item[]): Zotero.Item[] {
  return items.filter(item => shouldUpdateItemLabels(item));
}

export function setLabelsOnItem(item: Zotero.Item, labels: string[]): void {
  const title = (item.getField("title") as string) || "";
  const extra = (item.getField("extra") as string) || "";
  const managedExtra = splitManagedExtra(extra);
  // The title body may have been edited during a lookup or since Clear.
  // Strip only FileRenamer prefixes, preserving text like "[Review]".
  const baseTitle = stripLabel(title) || managedExtra.baseTitle || "";

  const finalLabels = normalizeLabels(labels);
  item.setField(
    "title",
    finalLabels.length > 0
      ? `${buildLabelPrefix(finalLabels)}${baseTitle}`.trim()
      : baseTitle,
  );

  item.setField(
    "extra",
    buildManagedExtra(managedExtra.otherLines, finalLabels, baseTitle),
  );
}

function updateItemWithManagedLabels(item: Zotero.Item, labels: string[]): boolean {
  const originalTitle = (item.getField("title") as string) || "";
  const originalExtra = (item.getField("extra") as string) || "";
  setLabelsOnItem(item, labels);

  const nextTitle = (item.getField("title") as string) || "";
  const nextExtra = (item.getField("extra") as string) || "";
  return nextTitle !== originalTitle || nextExtra !== originalExtra;
}

export async function reconcileLabelsOnItems(items: Zotero.Item[]): Promise<number> {
  let normalizedCount = 0;
  for (const item of items) {
    if (!shouldUpdateItemLabels(item) || item.isEditable?.() === false) continue;
    const labels = getLabelsFromItem(item);
    if (labels.filter(isBaseLabel).length > 1) continue;
    if (!updateItemWithManagedLabels(item, labels)) continue;
    await saveItemWithInternalGuard(item);
    normalizedCount++;
  }

  return normalizedCount;
}

function itemState(item: Zotero.Item): string {
  const title = String(item.getField("title") || "");
  const extra = String(item.getField("extra") || "");
  return JSON.stringify([
    item.deleted, getLabelUpdateMode(title, extra), getLabelsFromItem(item),
    deriveRecidFromItem(item) ?? externalIdentifiers(item),
  ]);
}

export async function getBasicItems(scope?: Zotero.Item[]) {
  const candidates = new Map<Zotero.Item, string>();
  const errors: string[] = [];
  const unresolved = new Set<string>();
  for (const item of scope ?? await getCurrentScopeItems()) {
    if (!item?.isRegularItem() || item.deleted) continue;
    const { basic } = itemLabels(item);
    if (basic.length > 1) {
      errors.push(`"${item.getField("title")}" has multiple basic labels. Skipped.`);
      for (const label of basic) unresolved.add(label);
    } else if (basic.length === 1) {
      candidates.set(item, basic[0]);
    }
  }
  return { items: [...candidates.keys()], candidates, unresolved, errors };
}

async function resolveRoots(store: RelationDatabase, scope: Zotero.Item[], targets: Zotero.Item[]) {
  const { items, candidates, unresolved, errors } = await getBasicItems(scope);
  const all = [...new Set([...items, ...targets])];
  const snapshots = new Map(all.map(item => [item, itemState(item)]));
  const recids = await resolveItemRecids(store, items.length ? all : [], errors);
  const roots = new Map<string, string>();
  for (const [item, label] of candidates) {
    const recid = recids.get(item);
    if (!recid) {
      errors.push(`Could not identify basic paper [${label}] in INSPIRE.`);
      unresolved.add(label);
    } else if (roots.has(label) && roots.get(label) !== recid) {
      errors.push(`[${label}] identifies different papers. Skipped this label.`);
      unresolved.add(label);
    } else {
      roots.set(label, recid);
    }
  }
  for (const label of unresolved) roots.delete(label);
  return { items, roots, unresolved, recids, errors, snapshots };
}

async function getNextBasicIndex(prefix: string): Promise<number> {
  const items = await getCurrentScopeItems();
  let maxIndex = 0;

  for (const item of items) {
    if (!item.isRegularItem()) continue;
    const baseLabel = getSingleBaseLabel(getLabelsFromItem(item));
    if (!baseLabel) continue;

    const num = getBasicIndexForPrefix(baseLabel, prefix);
    if (num !== null && num > maxIndex) {
      maxIndex = num;
    }
  }

  return maxIndex;
}

function getSingleBaseLabel(labels: string[]): string | null {
  const bases = normalizeLabels(labels).filter(isBaseLabel);
  return bases.length === 1 ? bases[0] : null;
}

function getNumericSuffix(label: string): number | null {
  const match = label.match(/(\d+)$/);
  return match ? parseInt(match[1], 10) : null;
}

export async function rewriteBasicLabelsToCurrentPrefix(): Promise<void> {
  const prefix = Settings.basicLabelPrefix;
  const scopeItems = await getCurrentScopeItems();

  const baseItems = scopeItems.filter(
    item => item.isRegularItem() && hasBasicLabel(getLabelsFromItem(item)),
  );

  if (baseItems.length === 0) {
    showCornerNotification(
      ADDON_NAME,
      "No basic references found to rewrite.",
      "warning",
    );
    return;
  }

  const warnings: string[] = [];
  const sortedBaseItems = [...baseItems].sort((a, b) => {
    const labelA = getSingleBaseLabel(getLabelsFromItem(a)) ?? "";
    const labelB = getSingleBaseLabel(getLabelsFromItem(b)) ?? "";
    const numA = getNumericSuffix(labelA);
    const numB = getNumericSuffix(labelB);

    if (numA !== null && numB !== null && numA !== numB) {
      return numA - numB;
    }
    if (numA !== null && numB === null) return -1;
    if (numA === null && numB !== null) return 1;

    const titleA = stripLabel(a.getField("title") as string);
    const titleB = stripLabel(b.getField("title") as string);
    const titleCmp = titleA.localeCompare(titleB);
    if (titleCmp !== 0) return titleCmp;

    return labelA.localeCompare(labelB);
  });

  let renamedCount = 0;
  let nextIndex = 0;
  for (const item of sortedBaseItems) {
    const currentLabels = getLabelsFromItem(item);
    const currentBase = getSingleBaseLabel(currentLabels);
    if (!currentBase) {
      warnings.push(`"${stripLabel(item.getField("title") as string)}" has multiple basic labels and was skipped.`);
      continue;
    }

    const derived = currentLabels.filter(isDerivedLabel);
    const nextBase = generateBasicLabel(nextIndex, prefix);
    nextIndex++;

    if (currentBase === nextBase) continue;

    if (!updateItemWithManagedLabels(item, [nextBase, ...derived])) {
      continue;
    }

    await saveItemWithInternalGuard(item);
    renamedCount++;
  }

  showCornerNotification(
    ADDON_NAME,
    [
      `Rewrote ${renamedCount} basic label(s) to the current prefix scheme.`,
      ...warnings.slice(0, 5),
    ],
    warnings.length > 0 ? "warning" : "success",
  );
}

export async function markAsBasic(items: Zotero.Item[]): Promise<void> {
  const prefix = Settings.basicLabelPrefix;
  if (!/^[A-Za-z]*$/.test(prefix)) {
    showCornerNotification(ADDON_NAME, "Use only letters A–Z or an empty basic label prefix.", "warning");
    return;
  }
  let nextIndex = await getNextBasicIndex(prefix);

  for (const item of items) {
    if (!item.isRegularItem() || item.isEditable?.() === false) continue;

    const currentTitle = item.getField("title") as string;
    const labels = getLabelsFromItem(item);

    if (hasBasicLabel(labels)) {
      Zotero.debug(`[${ADDON_NAME}] Item "${currentTitle}" already marked basic.`);
      continue;
    }

    const label = generateBasicLabel(nextIndex, prefix);
    nextIndex++;

    labels.push(label);
    if (!updateItemWithManagedLabels(item, labels)) {
      continue;
    }

    await saveItemWithInternalGuard(item);

    Zotero.debug(`[${ADDON_NAME}] Marked "${stripLabel(currentTitle)}" as [${label}]`);
  }
}

function labelsForRecord(
  recid: string | undefined,
  current: ItemLabels,
  roots: Map<string, BaseItemData>,
  unresolved: Set<string>,
): string[] {
  // Rebuild derived labels from the current view, including the empty set.
  // Only a still-present root whose relation cannot be checked warrants a
  // fallback. A cleared or out-of-view root can no longer supply a label.
  const derived = current.derived.filter(label => {
    const [base, suffix] = label.split("-");
    if (current.basic.includes(base)) return false;
    if (unresolved.has(base)) return true;
    const data = roots.get(base);
    const side = suffix.startsWith("C") ? "citations" : "references";
    return data && (!recid || !data.confirmed[side]);
  });

  if (recid) {
    for (const [base, data] of roots) {
      if (current.basic.includes(base)) continue;
      for (const side of ["references", "citations"] as const) {
        const index = data[side].get(recid);
        if (!index) continue;
        const prefix = `${base}-${side === "citations" ? "C" : ""}`;
        if (!data.confirmed[side] && derived.some(label =>
          label.startsWith(prefix) && /^\d+$/.test(label.slice(prefix.length)))) continue;
        derived.push(prefix + index);
      }
    }
  }
  return normalizeLabels([...current.basic, ...derived]);
}

/** The sole entry point for opening the database and contacting INSPIRE. */
export async function numberFromBasics(
  items: Zotero.Item[],
  options: NumberFromBasicsOptions = {},
): Promise<void> {
  const scope = options.scope ?? await getCurrentScopeItems();
  const warnings: string[] = [];
  const byLibrary = new Map<number, Zotero.Item[]>();
  for (const item of items) {
    if (!item?.isRegularItem() || item.deleted) continue;
    if (item.isEditable?.() === false) {
      warnings.push("Skipped a read-only item.");
      continue;
    }
    const title = String(item.getField("title") || "");
    const mode = getLabelUpdateMode(title, String(item.getField("extra") || ""));
    if (mode === "unlabeled" && !options.includeUnlabeled) continue;
    if (mode === "invalid-prefix" || itemLabels(item).basic.length > 1) {
      warnings.push(`"${title.slice(0, 40)}" has an invalid or ambiguous prefix. Left unchanged.`);
      continue;
    }
    const group = byLibrary.get(item.libraryID) ?? [];
    group.push(item);
    byLibrary.set(item.libraryID, group);
  }

  let changed = 0;
  let refreshed = 0;
  const records = new Map<string, BaseItemData>();
  await withRelationDatabase(warnings, async store => {
    for (const [libraryID, targets] of byLibrary) {
      const libraryScope = scope.filter(item => item.libraryID === libraryID);
      if (!libraryScope.length) {
        warnings.push("Could not read the current view. Labels left unchanged.");
        continue;
      }
      const { items: basics, roots, unresolved, recids, errors, snapshots } =
        await resolveRoots(store, libraryScope, targets);
      warnings.push(...errors);
      if (!roots.size && !unresolved.size) {
        warnings.push("No basic papers in this view. Use Mark to assign a basic label.");
      }

      const data = new Map<string, BaseItemData>();
      for (const [label, recid] of roots) {
        if (typeof addon !== "undefined" && !addon.data.alive) return;
        let record = records.get(recid);
        if (!record) {
          record = await fetchBaseItemData(store, recid, warnings);
          records.set(recid, record);
          if (record.refreshed) refreshed++;
        }
        data.set(label, record);
      }

      // A lookup may overlap a manual Clear or identifier edit.
      const changedSinceLookup = (item: Zotero.Item) => snapshots.get(item) !== itemState(item);
      if (basics.some(changedSinceLookup)) {
        warnings.push("Basic papers changed during lookup. Run Update again.");
        continue;
      }
      for (const item of targets) {
        if (typeof addon !== "undefined" && !addon.data.alive) return;
        const title = String(item.getField("title") || "").slice(0, 40);
        if (changedSinceLookup(item) || item.deleted || item.isEditable?.() === false) {
          warnings.push(`"${title}" changed during lookup. Left unchanged.`);
          continue;
        }
        const recid = recids.get(item);
        if (!recid && roots.size) warnings.push(`Could not identify "${title}" in INSPIRE.`);
        try {
          const labels = labelsForRecord(recid, itemLabels(item), data, unresolved);
          if (!labels.length && !shouldUpdateItemLabels(item)) {
            if (recid) warnings.push(`No relationship found for "${title}".`);
            continue;
          }
          if (updateItemWithManagedLabels(item, labels)) {
            await saveItemWithInternalGuard(item);
            changed++;
          }
        } catch (err) {
          warnings.push(`Could not update "${title}": ${err}`);
        }
      }
    }
  });

  if (!options.silent) {
    const lines: string[] = [];
    if (Settings.offlineMode) {
      lines.push("Offline mode. Used the local database.");
    } else if (records.size) {
      const recent = [...records.values()].filter(record =>
        !record.refreshed && record.confirmed.references && record.confirmed.citations,
      ).length;
      if (refreshed) lines.push(`Refreshed INSPIRE data for ${refreshed} basic paper(s).`);
      if (recent) lines.push(`Reused recent data for ${recent} basic paper(s).`);
    }
    lines.push(`Updated labels on ${changed} item(s).`, ...warnings.slice(0, 5));
    if (warnings.length > 5) lines.push(`…and ${warnings.length - 5} more warnings.`);
    showCornerNotification(ADDON_NAME, lines, warnings.length ? "warning" : "success");
  }
}

export async function clearLabels(items: Zotero.Item[]): Promise<void> {
  let clearedCount = 0;

  for (const item of items) {
    if (!item.isRegularItem() || item.isEditable?.() === false) continue;

    const currentTitle = item.getField("title") as string;
    const strippedTitle = stripLabel(currentTitle);

    let hasChanges = false;
    if (strippedTitle !== currentTitle) {
      item.setField("title", strippedTitle);
      hasChanges = true;
    }

    const extra = (item.getField("extra") as string) || "";
    const managedExtra = splitManagedExtra(extra);
    if (extractLabelsFromExtra(extra)) {
      const newExtra = buildManagedExtra(managedExtra.otherLines, [], strippedTitle);
      item.setField("extra", newExtra);
      hasChanges = true;
    }

    if (hasChanges) {
      await saveItemWithInternalGuard(item);
      clearedCount++;
    }
  }

  Zotero.debug(`[${ADDON_NAME}] Cleared labels from ${clearedCount} item(s)`);
}

export async function autoCorrectLabels(_items: Zotero.Item[]): Promise<void> {
  const { items: baseItems, errors } = await getBasicItems();
  if (baseItems.length === 0) {
    showCornerNotification(
      ADDON_NAME,
      "No basic references found to auto-correct.",
      "warning",
    );
    return;
  }

  const usedNumbers = new Set<number>();
  for (const item of baseItems) {
    const labels = getLabelsFromItem(item);
    const bases = labels.filter(isBaseLabel);
    for (const b of bases) {
      const m = b.match(/^(\d+)$/);
      if (m) usedNumbers.add(parseInt(m[1], 10));
    }
  }

  baseItems.sort((a, b) => {
    const sa = stripLabel(a.getField("title") as string);
    const sb = stripLabel(b.getField("title") as string);
    return sa.localeCompare(sb);
  });

  let nextNum = 1;
  for (const item of baseItems) {
    const labels = getLabelsFromItem(item);
    const bases = labels.filter(isBaseLabel);

    if (bases.length === 1 && /^\d+$/.test(bases[0])) {
      continue;
    }

    while (usedNumbers.has(nextNum)) nextNum++;
    usedNumbers.add(nextNum);

    const derived = labels.filter(isDerivedLabel);
    if (updateItemWithManagedLabels(item, [`${nextNum}`, ...derived])) {
      await saveItemWithInternalGuard(item);
    }
    nextNum++;
  }

  if (errors.length > 0) {
    showCornerNotification(
      ADDON_NAME,
      ["Auto-correct warnings", ...errors.slice(0, 5)],
      "warning",
    );
  }
}

export async function removeLabelsFromFile(): Promise<void> {
  const win = Zotero.getMainWindow();
  if (!win) return;

  const fp = Components.classes["@mozilla.org/filepicker;1"].createInstance(
    Components.interfaces.nsIFilePicker,
  );
  fp.init(win, "Select a text or bib file", Components.interfaces.nsIFilePicker.modeOpen);
  fp.appendFilter("Text and Bib file", "*.txt;*.bib");
  fp.appendFilter("All Files", "*.*");

  fp.open((result: number) => {
    if (result !== Components.interfaces.nsIFilePicker.returnOK || !fp.file) return;

    try {
      const file = fp.file;
      const path = file.path;
      const decoder = new TextDecoder("utf-8");
      const data = Zotero.File.getContents(file);
      if (typeof data !== "string" && !data) {
        showCornerNotification(ADDON_NAME, "Failed to read file.", "error");
        return;
      }
      const rawText = typeof data === "string" ? data : decoder.decode(data);

      const STRIP_REGEX = /\[[^\]\s]+\]\s*/g;
      const newText = rawText.replace(STRIP_REGEX, "");

      const extIndex = path.lastIndexOf(".");
      let newPath = "";
      if (extIndex !== -1) {
        newPath = path.substring(0, extIndex) + "_C" + path.substring(extIndex);
      } else {
        newPath = path + "_C";
      }

      Zotero.File.putContents(Zotero.File.pathToFile(newPath), newText);
      showCornerNotification(
        ADDON_NAME,
        ["Labels stripped successfully.", newPath],
        "success",
      );
    } catch (err) {
      Zotero.logError(err as Error);
      showCornerNotification(
        ADDON_NAME,
        `Error processing file: ${String(err)}`,
        "error",
      );
    }
  });
}
