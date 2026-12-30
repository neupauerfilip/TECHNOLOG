import { app, BrowserWindow } from "electron";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const start = performance.now();
const root = new URL("../../../", import.meta.url);
const inventory = readFileSync(new URL("offline-assets.js", root), "utf8");
const allowed = new Set(
  Array.from(
    inventory.matchAll(/^  "([^"]+)": "sha256-/gm),
    (m) => new URL(m[1]!, root).href,
  ),
);
const entry = new URL("index.html?ukazka=plan", root);
allowed.add(entry.href);
app.setPath("userData", mkdtempSync(join(tmpdir(), "technolog-probe-")));
app.enableSandbox();
app.disableHardwareAcceleration();

/**
 * Spustí stávající nástřih v izolovaném okně bez přístupu k síti a IPC aplikace.
 * @returns Po kontrole změny řad a šířky dokončí měření procesu.
 * @throws Při chybě načtení, přístupu k Node v rendereru nebo selhání ovládání.
 * @remarks Výhradně pevná ukázka 0.61 bez uživatelských dat. Měří ms od vstupu do modulu a pracovní sadu procesů v KiB.
 */
async function probe(): Promise<void> {
  await app.whenReady();
  console.log("READY");
  const win = new BrowserWindow({
    width: 1300,
    height: 840,
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      partition: "probe",
      backgroundThrottling: false,
    },
  });
  const page = win.webContents;
  page.session.webRequest.onBeforeRequest((details, respond) =>
    respond({ cancel: !allowed.has(details.url) }),
  );
  page.session.setPermissionRequestHandler((_page, _permission, respond) =>
    respond(false),
  );
  page.session.setPermissionCheckHandler(() => false);
  page.setWindowOpenHandler(() => ({ action: "deny" }));
  page.on("will-navigate", (e) => e.preventDefault());
  await win.loadURL(entry.href);
  console.log("LOADED");
  const loaded = performance.now();
  const ok: unknown = await page.executeJavaScript(`(async()=>{
 if(typeof require!=="undefined"||typeof process!=="undefined")return false;
 if(!document.body.innerText.includes("0.61"))return false;
 for(const id of ["rows2","passes2"]){
   document.getElementById(id).click();
 }
 const original=manual.B;
 const field=document.getElementById("num-B");
 field.focus();
 field.value=String(original+6.37);
 field.dispatchEvent(new Event('input',{bubbles:true}));
 field.dispatchEvent(new Event('change',{bubbles:true}));
 field.blur();
 return acrossRows(manual)&&feedPattern().tools.length===1&&Math.abs(manual.B-original-6.37)<1e-7&&!manual.autoB&&planIssues().length===0;
 })()`);
  assert.equal(ok, true);
  const image = await page.capturePage();
  assert(!image.isEmpty());
  console.log(
    "DESKTOP OK",
    JSON.stringify({
      platform: process.platform,
      electron: process.versions.electron,
      loadMs: loaded - start,
      processes: app
        .getAppMetrics()
        .map((m) => [m.type, m.memory.workingSetSize]),
      size: image.getSize(),
    }),
  );
}
// Načtení ES modulu musí skončit dříve, než Electron vyvolá ready.
const timer = setTimeout(() => {
  console.error("TIMEOUT");
  app.exit(2);
}, 60000);
void probe()
  .then(() => {
    clearTimeout(timer);
    app.exit(0);
  })
  .catch((error: unknown) => {
    console.error(error);
    app.exit(1);
  });
