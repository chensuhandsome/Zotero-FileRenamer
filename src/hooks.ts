/**
 * Lifecycle hooks for Zotero FileRenamer plugin.
 */

import { config } from "../package.json";
import { registerMenu, unregisterMenu } from "./modules/menu";
import { unregisterFileRenamerColumn } from "./modules/itemTreeColumns";
import {
  consumeInternalLabelUpdate,
  filterItemsEligibleForLabelUpdate,
  reconcileLabelsOnItems,
} from "./modules/labeler";
import {
  installBasicTitleStyler,
  refreshBasicTitleStyling,
  uninstallBasicTitleStyler,
} from "./modules/titleStyler";

let titleStylingPrefObserverIDs: symbol[] = [];
let itemNotifierID: string | undefined;
let pendingItemUpdateTimer: ReturnType<typeof setTimeout> | undefined;
let itemUpdateFlushInFlight = false;
const pendingItemIDs = new Set<number>();
const ITEM_UPDATE_DEBOUNCE_MS = 350;

function ensurePendingItemFlush(): void {
  if (pendingItemUpdateTimer) {
    return;
  }

  pendingItemUpdateTimer = setTimeout(() => {
    pendingItemUpdateTimer = undefined;
    void flushPendingItemUpdates();
  }, ITEM_UPDATE_DEBOUNCE_MS);
}

async function flushPendingItemUpdates(): Promise<void> {
  if (itemUpdateFlushInFlight || !pendingItemIDs.size) return;
  const ids = [...pendingItemIDs];
  pendingItemIDs.clear();
  itemUpdateFlushInFlight = true;
  try {
    const items = filterItemsEligibleForLabelUpdate(Zotero.Items.get(ids));
    if (!items.length) return;
    await reconcileLabelsOnItems(items);
    refreshBasicTitleStyling();
  } catch (err) {
    Zotero.logError(`[FileRenamer] Failed title reconciliation: ${err}`);
  } finally {
    itemUpdateFlushInFlight = false;
    if (pendingItemIDs.size) ensurePendingItemFlush();
  }
}

function registerItemNotifier(): void {
  if (itemNotifierID) {
    return;
  }

  try {
    const callback = {
      notify: async (
        event: string,
        type: string,
        ids: number[] | string[],
      ) => {
        if (type !== "item" || (event !== "add" && event !== "modify")) {
          return;
        }

        for (const id of ids) {
          const itemID = typeof id === "string" ? parseInt(id, 10) : id;
          if (!Number.isFinite(itemID)) {
            continue;
          }
          if (consumeInternalLabelUpdate(itemID)) {
            continue;
          }
          pendingItemIDs.add(itemID);
        }

        if (pendingItemIDs.size) ensurePendingItemFlush();
      },
    };

    itemNotifierID = Zotero.Notifier.registerObserver(
      callback,
      ["item"],
      "zotero-filerenamer-item-notifier",
    );
  } catch (err) {
    Zotero.logError(`[FileRenamer] Failed to register item notifier: ${err}`);
  }
}

function unregisterItemNotifier(): void {
  if (pendingItemUpdateTimer) {
    clearTimeout(pendingItemUpdateTimer);
    pendingItemUpdateTimer = undefined;
  }
  pendingItemIDs.clear();

  if (!itemNotifierID) {
    return;
  }

  try {
    Zotero.Notifier.unregisterObserver(itemNotifierID);
  } catch {
    //
  }
  itemNotifierID = undefined;
}

export async function onStartup(): Promise<void> {
  await Promise.all([
    Zotero.initializationPromise,
    Zotero.unlockPromise,
    Zotero.uiReadyPromise,
  ]);

  // Register preferences pane.
  try {
    (Zotero.PreferencePanes as any).register({
      pluginID: "zotero-filerenamer@user",
      src: rootURI + "content/preferences.xhtml",
      label: "FileRenamer",
      defaultXUL: true,
    });
    Zotero.debug("[FileRenamer] Preferences pane registered successfully");
  } catch (err) {
    Zotero.logError("[FileRenamer] Failed to register preferences pane: " + err);
  }

  await onMainWindowLoad(Zotero.getMainWindow());

  Zotero.debug("[FileRenamer] Plugin started");
}

export async function onMainWindowLoad(_win: Window): Promise<void> {
  registerMenu(_win);
  unregisterFileRenamerColumn();
  installBasicTitleStyler();
  refreshBasicTitleStyling();
  registerItemNotifier();

  if (
    titleStylingPrefObserverIDs.length === 0 &&
    (Zotero.Prefs as any).registerObserver
  ) {
    const prefNames = [
      `${config.prefsPrefix}.highlightBasicTitles`,
      `${config.prefsPrefix}.labelColor`,
      `${config.prefsPrefix}.highlightDerivedTitles`,
      `${config.prefsPrefix}.derivedTitleColor`,
    ];

    titleStylingPrefObserverIDs = prefNames.map((prefName) =>
      Zotero.Prefs.registerObserver(
        prefName,
        () => {
          refreshBasicTitleStyling();
        },
        true,
      ),
    );
  }

  Zotero.debug("[FileRenamer] Menu registered");
}

export async function onMainWindowUnload(_win: Window): Promise<void> {
  unregisterMenu(_win);
}

export function onShutdown(): void {
  unregisterMenu();
  unregisterItemNotifier();
  for (const observerID of titleStylingPrefObserverIDs) {
    try {
      Zotero.Prefs.unregisterObserver(observerID);
    } catch {
      //
    }
  }
  titleStylingPrefObserverIDs = [];
  uninstallBasicTitleStyler();
  addon.data.alive = false;
  delete (Zotero as any)[config.addonInstance];
  Zotero.debug("[FileRenamer] Plugin shut down");
}
