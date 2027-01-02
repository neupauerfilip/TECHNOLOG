import { BrowserWindow } from "electron";
import { fold } from "../core/library.mts";
import { renderCatalog, type BrowserAction } from "../app/material-browser.mts";
import { csBrowser, enBrowser } from "../i18n/material-browser.mts";
import { csSources, enSources } from "../i18n/library.mts";
import { csMaterial, enMaterial } from "../i18n/material.mts";
import { csEditor, enEditor } from "../i18n/material-editor.mts";
import type { MaterialSummary, MaterialDetail } from "../storage/material.mts";
import type { connectProjects } from "./project-client.mts";
import { showMaterial } from "./material-window.mts";

/** Předává izolovanému katalogu pouze metadata. ID i oprávnění k úpravě určuje hlavní proces. */
export async function browseMaterials(
  parent: BrowserWindow,
  english: boolean,
  request: ReturnType<typeof connectProjects>["request"],
) {
  const rows = await request<MaterialSummary[]>({ kind: "materialIndex" });
  if (parent.isDestroyed()) return;
  const win = new BrowserWindow({
    parent,
    modal: true,
    show: false,
    width: 1010,
    height: 730,
    minWidth: 370,
    minHeight: 420,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });
  win.removeMenu();
  const page = win.webContents;
  page.setWindowOpenHandler(() => ({ action: "deny" }));
  page.on("will-navigate", (e) => e.preventDefault());
  // Windows může zrušit čekající skript mezi událostmi close a closed.
  let closing = false;
  win.once("close", () => {
    closing = true;
  });
  const closed = new Promise<null>((resolve) =>
    win.once("closed", () => resolve(null)),
  );
  try {
    await win.loadURL("about:blank");
    const args = [
      rows,
      english ? enMaterial : csMaterial,
      english ? enSources : csSources,
      english ? enBrowser : csBrowser,
      english ? enEditor.add : csEditor.add,
      english ? "en" : "cs",
    ]
      .map((x) => JSON.stringify(x))
      .join(",");
    let initialize = `window.nextCatalog=(${renderCatalog.toString()})(${args},${fold.toString()});`;
    let history: MaterialSummary[] | null = null;
    let change: MaterialSummary[] | null | undefined;
    while (!win.isDestroyed()) {
      const pending = page.executeJavaScript(
        `${initialize}window.nextCatalog(${JSON.stringify(change) ?? ""})`,
      );
      initialize = "";
      change = undefined;
      if (!win.isVisible()) win.show();
      const action: BrowserAction | null = await Promise.race([
        pending,
        closed,
      ]);
      if (!action || action.kind === "close" || win.isDestroyed()) return;
      if (action.kind === "back") {
        history = change = null;
        continue;
      }
      if (action.kind === "add") return "add" as const;
      if (!("index" in action) || !Number.isSafeInteger(action.index))
        throw Error("MATERIAL_SELECTION");
      const row: MaterialSummary | undefined = (history ?? rows)[action.index];
      if (!row) throw Error("MATERIAL_SELECTION");
      const id: string = row.id;
      const revision: number = row.revision;
      if (action.kind === "history" && !history) {
        history = await request<MaterialSummary[]>({
          kind: "materialHistory",
          id,
        });
        if (!history.length) throw Error("MATERIAL_MISSING");
        change = history;
        continue;
      }
      if (action.kind !== "open") throw Error("MATERIAL_SELECTION");
      const detail = await request<MaterialDetail | undefined>({
        kind: "materialDetail",
        id,
        revision,
      });
      if (!detail) throw Error("MATERIAL_MISSING");
      if (win.isDestroyed()) return;
      const editable = !history;
      if ((await showMaterial(win, detail, english, editable)) && editable)
        return { id, detail };
    }
  } catch (error) {
    if (closing) await closed;
    else if (!win.isDestroyed()) throw error;
  } finally {
    if (!win.isDestroyed()) win.destroy();
  }
}
