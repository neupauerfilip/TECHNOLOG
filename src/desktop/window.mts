import {
  app,
  BrowserWindow,
  ipcMain,
  protocol,
  session,
  type IpcMainEvent,
  type IpcMainInvokeEvent,
} from "electron";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { GeometryProcess } from "./geometry-process.mts";

import { readMesh } from "./mesh-reader.mts";
const scheme = "technolog";
const home = "technolog://app/index.html";
const root = new URL("../../../", import.meta.url);
protocol.registerSchemesAsPrivileged([
  {
    scheme,
    privileges: { standard: true, secure: true, supportFetchAPI: true },
  },
]);
app.enableSandbox();

/**
 * Vytvoří jediné pracovní okno nad původním HTML a přesným seznamem místních zdrojů.
 * @param visible - Při automatickém testu lze skrýt okno.
 * @returns Načtené okno s přístupem pouze ke dvěma operacím měření.
 * @throws Při chybě inventáře nebo načtení.
 * @remarks Hostitele spouštět jednou za život hlavního procesu.
 */
export async function openEditor(visible: boolean): Promise<BrowserWindow> {
  await app.whenReady();
  const ses = session.defaultSession;
  const inventory = readFileSync(new URL("offline-assets.js", root), "utf8");
  const files = new Map<string, URL>();
  for (const match of inventory.matchAll(/^  "([^"]+)": "sha256-/gm)) {
    const file = match[1]!;
    files.set(new URL(file, home).href, new URL(file.split("?")[0]!, root));
  }
  files.set("technolog://app/view.mjs", new URL("./view.mjs", import.meta.url));
  files.set(
    "technolog://app/i18n/desktop.mjs",
    new URL("../i18n/desktop.mjs", import.meta.url),
  );
  files.set(
    "technolog://app/exports/measurement.mjs",
    new URL("../exports/measurement.mjs", import.meta.url),
  );
  ses.protocol.handle(scheme, async (req) => {
    const file = files.get(req.url);
    if (!file || req.method !== "GET")
      return new Response(null, { status: 404 });
    if (req.url === home) {
      const html = await readFile(file, "utf8");
      return new Response(
        html.replace(
          "</html>",
          '<script type="module" src="view.mjs"></script></html>',
        ),
        {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Content-Security-Policy":
              "default-src 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; manifest-src 'self'; base-uri 'none'; frame-src 'none'; form-action 'none'",
          },
        },
      );
    }
    const type = file.pathname.endsWith(".css")
      ? "text/css"
      : file.pathname.endsWith(".png")
        ? "image/png"
        : file.pathname.endsWith(".webmanifest")
          ? "application/manifest+json"
          : "text/javascript";
    return new Response(new Uint8Array(await readFile(file)), {
      headers: { "Content-Type": type },
    });
  });
  ses.setPermissionRequestHandler((_contents, _permission, answer) =>
    answer(false),
  );
  ses.setPermissionCheckHandler(() => false);
  const win = new BrowserWindow({
    width: 1300,
    height: 840,
    show: visible,
    autoHideMenuBar: true,
    webPreferences: {
      preload: fileURLToPath(new URL("./preload.cjs", import.meta.url)),
      sandbox: true,
      nodeIntegration: false,
      contextIsolation: true,
    },
  });
  const page = win.webContents;
  page.on("will-navigate", (e) => e.preventDefault());
  page.setWindowOpenHandler(() => ({ action: "deny" }));
  const client = new GeometryProcess();
  let revision = 0;
  /** Kontroluje odesílatele proti hlavnímu rámci a pevné adrese editoru. */
  function trusted(event: IpcMainEvent | IpcMainInvokeEvent): boolean {
    return (
      !win.isDestroyed() &&
      event.sender === page &&
      event.senderFrame === page.mainFrame &&
      event.senderFrame.url === home
    );
  }
  let mesh: AbortController | undefined;
  ipcMain.handle("geometry:mesh", (event, bytes: unknown, iges: unknown) => {
    if (
      !trusted(event) ||
      !(bytes instanceof Uint8Array) ||
      bytes.byteLength === 0 ||
      bytes.byteLength > 256 * 1024 * 1024 ||
      typeof iges !== "boolean"
    )
      throw new Error("BAD_REQUEST");
    mesh?.abort();
    mesh = new AbortController();
    return readMesh(bytes, iges, mesh.signal);
  });
  ipcMain.handle("geometry:measure", async (event, data: unknown) => {
    if (!trusted(event) || !(data instanceof Uint8Array))
      throw new Error("BAD_REQUEST");
    return client.measure(data, ++revision, () => revision);
  });
  ipcMain.on("geometry:cancel", (event) => {
    if (trusted(event)) client.cancel();
  });
  page.on("did-start-navigation", () => {
    client.cancel();
    mesh?.abort();
  });
  win.on("closed", () => {
    client.cancel();
    mesh?.abort();
    ipcMain.removeHandler("geometry:mesh");
    ipcMain.removeHandler("geometry:measure");
    ipcMain.removeAllListeners("geometry:cancel");
  });
  await win.loadURL(home);
  return win;
}
