import { BrowserWindow } from "electron";
import type { MaterialDetail } from "../storage/material.mts";
import { csSources, enSources } from "../i18n/library.mts";
import { csMaterial, enMaterial } from "../i18n/material.mts";
import { renderMaterial } from "../app/material-card.mts";

/** Izolované okno má pouze snímek jedné revize a nemůže měnit projekt. */
export async function showMaterial(
  parent: BrowserWindow,
  detail: MaterialDetail,
  english: boolean,
) {
  if (parent.isDestroyed()) return;
  const win = new BrowserWindow({
    parent,
    modal: true,
    show: false,
    width: 1100,
    height: 760,
    minWidth: 370,
    minHeight: 380,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.removeMenu();
  const page = win.webContents;
  page.setWindowOpenHandler(() => ({ action: "deny" }));
  page.on("will-navigate", (e) => e.preventDefault());
  const closed = new Promise<void>((resolve) =>
    win.once("closed", () => resolve()),
  );
  try {
    await win.loadURL("about:blank");
    const args = [
      detail,
      english ? enMaterial : csMaterial,
      english ? enSources : csSources,
      english ? "en" : "cs",
    ]
      .map((x) => JSON.stringify(x))
      .join(",");
    const pending = page.executeJavaScript(
      `(${renderMaterial.toString()})(${args})`,
    );
    win.show();
    await Promise.race([pending, closed]);
  } catch (error) {
    if (!win.isDestroyed()) throw error;
  } finally {
    if (!win.isDestroyed()) win.destroy();
  }
}
