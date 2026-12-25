/**
 * Right-click context menu registration for FileRenamer.
 */

import { markAsBasic, numberFromBasics, clearLabels } from "./labeler";
import { showCornerNotification } from "./notifications";

const MENU_ID_PREFIX = "filerenamer-menu";

export function registerMenu(win: Window = Zotero.getMainWindow()): void {
  const doc = win?.document;
  if (!doc) return;

  unregisterMenu(win);

  const itemMenu = doc.getElementById("zotero-itemmenu");
  if (!itemMenu) return;

  const separator = doc.createXULElement("menuseparator");
  separator.id = `${MENU_ID_PREFIX}-separator`;
  itemMenu.appendChild(separator);

  // Main FileRenamer Menu container
  const mainMenu = doc.createXULElement("menu");
  mainMenu.id = `${MENU_ID_PREFIX}-main`;
  mainMenu.setAttribute("label", "FileRenamer");
  itemMenu.appendChild(mainMenu);

  const mainPopup = doc.createXULElement("menupopup");
  mainMenu.appendChild(mainPopup);

  const actions = {
    Update: (items: Zotero.Item[]) => numberFromBasics(items, {
      includeUnlabeled: true,
    }),
    Mark: markAsBasic,
    Clear: clearLabels,
  };

  let busy = false;
  for (const [label, action] of Object.entries(actions)) {
    const command = doc.createXULElement("menuitem");
    command.id = `${MENU_ID_PREFIX}-${label.toLowerCase()}`;
    command.setAttribute("label", label);
    command.addEventListener("command", async () => {
      if (busy) return;
      const items = ZoteroPane.getSelectedItems().filter((item: Zotero.Item) => item?.isRegularItem?.());
      if (!items.length) return;
      busy = true;
      mainMenu.setAttribute("disabled", "true");
      try {
        if (label === "Update") {
          showCornerNotification("FileRenamer", "Updating INSPIRE relationships and selected labels…", "info", 2500);
        }
        await action(items);
      } catch (err) {
        Zotero.logError(`[FileRenamer] ${label} failed: ${err}`);
        showCornerNotification("FileRenamer", `${label} failed. ${err}`, "error");
      } finally {
        busy = false;
        mainMenu.removeAttribute("disabled");
      }
    });
    mainPopup.appendChild(command);
  }
}

export function unregisterMenu(win: Window = Zotero.getMainWindow()): void {
  const doc = win?.document;
  if (!doc) return;

  const sep = doc.getElementById(`${MENU_ID_PREFIX}-separator`);
  if (sep) sep.remove();

  const main = doc.getElementById(`${MENU_ID_PREFIX}-main`);
  if (main) main.remove();
}
