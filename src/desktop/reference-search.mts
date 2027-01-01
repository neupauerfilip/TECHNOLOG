import { BrowserWindow } from "electron";
import { fold, type Area, type ReferenceResult } from "../core/library.mts";
import type { csSources } from "../i18n/library.mts";

import { renderSearch } from "../app/reference-results.mts";
/** Výběr ze snímku aktuálních revizí bez přístupu k editoru nebo k databázi. */
export async function searchReferences(
  parent: BrowserWindow,
  t: typeof csSources,
  labels: Record<Area, string>,
  english: boolean,
  rows: ReferenceResult[],
  initialArea: Area | "" = "",
) {
  const win = new BrowserWindow({
    parent,
    modal: true,
    show: false,
    width: 820,
    height: 610,
    minWidth: 370,
    minHeight: 380,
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
  const closed = new Promise<null>((resolve) =>
    win.once("closed", () => resolve(null)),
  );
  try {
    await win.loadURL("about:blank");
    const args = [t, labels, english ? "en" : "cs", rows]
      .map((x) => JSON.stringify(x))
      .join(",");
    const pending = page.executeJavaScript(
      `(${renderSearch.toString()})(${args},${fold.toString()},${JSON.stringify(initialArea)})`,
    );
    win.show();
    const index: unknown = await Promise.race([pending, closed]);
    return typeof index === "number" && Number.isSafeInteger(index)
      ? rows[index]
      : undefined;
  } catch (error) {
    if (!win.isDestroyed()) throw error;
  } finally {
    if (!win.isDestroyed()) win.destroy();
  }
}
