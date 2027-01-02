import { renderEditor, type CitationOption } from "../app/material-editor.mts";
import { csEditor, enEditor } from "../i18n/material-editor.mts";
import { materialUnits, type MaterialCard } from "../core/material.mts";
import { BrowserWindow, dialog } from "electron";
import type { MaterialDetail } from "../storage/material.mts";
import { csSources, enSources } from "../i18n/library.mts";
import { csMaterial, enMaterial } from "../i18n/material.mts";
import { renderMaterial } from "../app/material-card.mts";

/** Izolované okno má pouze snímek jedné revize a nemůže měnit projekt. */
export async function showMaterial(
  parent: BrowserWindow,
  detail: MaterialDetail,
  english: boolean,
  editable: boolean,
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
  // Windows může zrušit čekající skript mezi událostmi close a closed.
  let closing = false;
  win.once("close", () => {
    closing = true;
  });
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
      editable,
    ]
      .map((x) => JSON.stringify(x))
      .join(",");
    const pending = page.executeJavaScript(
      `(${renderMaterial.toString()})(${args})`,
    );
    win.show();
    return (await Promise.race([pending, closed])) === true;
  } catch (error) {
    if (closing) await closed;
    else if (!win.isDestroyed()) throw error;
  } finally {
    if (!win.isDestroyed()) win.destroy();
  }
}

/** Při konfliktu ponechá formulář otevřený. Kopii lze uložit až dalším potvrzením. */
export async function editMaterial(
  parent: BrowserWindow,
  english: boolean,
  initial: MaterialCard | null,
  refs: CitationOption[],
  submit: (card: MaterialCard, copy: boolean) => Promise<void>,
) {
  if (parent.isDestroyed()) return false;
  const s = english ? enSources : csSources,
    e = english ? enEditor : csEditor;
  const win = new BrowserWindow({
    parent,
    modal: true,
    show: false,
    width: 1100,
    height: 875,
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
  page.on("will-navigate", (ev) => ev.preventDefault());
  const closed = new Promise<null>((resolve) =>
    win.once("closed", () => resolve(null)),
  );
  let submitting = false;
  win.on("close", (ev) => {
    if (
      submitting ||
      dialog.showMessageBoxSync(win, {
        message: e.discard,
        buttons: [s.cancel, s.close],
        cancelId: 0,
        defaultId: 0,
      }) !== 1
    )
      ev.preventDefault();
  });
  try {
    await win.loadURL("about:blank");
    const args = [
      initial,
      refs,
      materialUnits,
      english ? enMaterial : csMaterial,
      s,
      e,
      english ? "en" : "cs",
    ]
      .map((x) => JSON.stringify(x))
      .join(",");
    await page.executeJavaScript(
      `window.nextMaterial=(${renderEditor.toString()})(${args});void 0`,
    );
    let message = "",
      copy = false;
    while (!win.isDestroyed()) {
      const pending = page.executeJavaScript(
        `window.nextMaterial(${JSON.stringify(message)},${copy})`,
      );
      if (!message) win.show();
      const card: MaterialCard | null = await Promise.race([pending, closed]);
      if (!card || win.isDestroyed()) return false;
      submitting = true;
      try {
        await submit(card, copy);
        return true;
      } catch (cause) {
        const code = cause instanceof Error ? cause.message : "";
        if (code === "MATERIAL_CONFLICT") {
          copy = true;
          message = e.conflict;
        } else
          message =
            code === "MATERIAL_SOURCE_MISSING" ? e.missing : s.saveFailed;
      } finally {
        submitting = false;
      }
    }
    return false;
  } finally {
    if (!win.isDestroyed()) win.destroy();
  }
}
