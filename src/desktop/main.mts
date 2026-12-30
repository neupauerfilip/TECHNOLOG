import { cs } from "../i18n/desktop.mjs";
import { app } from "electron";
import { openEditor } from "./window.mts";

app.on("window-all-closed", () => app.quit());

/**
 * Po spuštění z nabídky Start ukáže hlavní okno až po ověření připravenosti
 * editoru. Předchozí kopii označí v záhlaví. Přímý start zůstává původní.
 * @throws Při neúplné inicializaci editoru ukončí hostitel proces s chybou.
 */
async function startEditor(): Promise<void> {
  const mode = process.env.TECHNOLOG_LAUNCH;
  const supervised =
    app.isPackaged && (mode === "current" || mode === "previous");
  const win = await openEditor(!supervised);
  if (!supervised) return;
  const ready: unknown = await win.webContents.executeJavaScript(
    'typeof go==="function" && !!document.querySelector("#mode") && !!document.querySelector("#content button")',
  );
  if (ready !== true) throw new Error("EDITOR_NOT_READY");
  const previous = mode === "previous";
  win.setTitle(
    "TECHNOLOG " +
      app.getVersion() +
      (previous ? " · " + cs.previousVersion : ""),
  );
  win.show();
}
void startEditor().catch(() => {
  console.error("EDITOR_START_FAILED");
  app.exit(1);
});
