import { app, BrowserWindow, nativeImage } from "electron";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";
import { openEditor } from "../src/desktop/window.mts";

app.setPath("userData", mkdtempSync(join(tmpdir(), "technolog-visual-")));
app.disableHardwareAcceleration();
const output = "dist/visual";
mkdirSync(output, { recursive: true });
const scenes = ["home", "layout", "cycle"] as const;
type Scene = (typeof scenes)[number];

/**
 * Změří a zachytí celou pracovní plochu do spodní navigace včetně.
 * @param win - Izolované okno referenčního webu nebo desktopu.
 * @param width - Šířka pracovní plochy v CSS pixelech.
 * @param theme - Motiv původního editoru.
 * @param scene - Úvod nebo vybraná část stejné úlohy.
 * @param name - Jednoznačný název výstupního snímku.
 * @returns Vykreslené pixely a stav geometrie i ovládání.
 */
async function capture(
  win: BrowserWindow,
  width: number,
  theme: string,
  scene: Scene,
  name: string,
) {
  const page = win.webContents;
  const cdp = page.debugger;
  console.log("Rendering", name);
  win.show();
  win.focus();
  await cdp.sendCommand("Emulation.setDeviceMetricsOverride", {
    width,
    height: width === 1280 ? 800 : 768,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await cdp.sendCommand("Input.dispatchMouseEvent", {
    type: "mouseMoved",
    x: 1,
    y: 1,
  });
  const state: {
    width: number;
    overflow: number;
    height: number;
    art: number;
    controls: number;
    geometry: string;
    theme: string;
  } = await page.executeJavaScript(`(async()=>{
 themeSelect("${theme}");
 welcome=${scene === "home"};
 if(!welcome){
   partReady=true;materialReady=true;stockMode="strip";opts.fitStock=true;c.L=2000;
   suggestPlans();manual=plan("across",90);applyPlan();
 }
 go(${scene === "home" ? 0 : scene === "layout" ? 1 : 2});
 window.scrollTo(0,0);
 document.activeElement?.blur();
 await document.fonts.ready;
 await new Promise(resolve=>setTimeout(resolve,180));
 const art=document.querySelector("${scene === "home" ? "#start" : scene === "layout" ? "#nestCanvas" : "#cycle"}");
 const controls=[...document.querySelectorAll("#content button,#content input,#content select")].filter(el=>el.getClientRects().length);
 return {width:innerWidth,overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,
 height:Math.ceil(Math.max(...["content","next"].map(id=>document.getElementById(id).getBoundingClientRect().bottom))),
 art:art?.getBoundingClientRect().width??0,controls:controls.length,
 geometry:JSON.stringify(welcome?G:[G,manual.parts,manual.B,manual.P,actions,stops]),
 theme:document.documentElement.dataset.theme};
 })()`);
  assert.equal(state.width, width);
  assert.equal(state.theme, theme);
  assert.ok(
    state.height > 200 && state.height < 8000,
    name + " height " + state.height,
  );
  console.log("Capturing", name, width, state.height);
  const shot: { data: string } = await cdp.sendCommand(
    "Page.captureScreenshot",
    {
      format: "png",
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width, height: state.height, scale: 1 },
    },
  );
  const png = Buffer.from(shot.data, "base64");
  writeFileSync(join(output, name + ".png"), png);
  const image = nativeImage.createFromBuffer(png);
  assert.deepEqual(image.getSize(), { width, height: state.height });
  assert.ok(
    state.art > (scene === "home" ? 50 : 250),
    name + " drawing " + state.art,
  );
  assert.ok(state.controls > 0, name + " controls");
  assert.ok(state.overflow <= 1, name + " overflow " + state.overflow);
  return { state, bitmap: image.toBitmap() };
}

/** Porovná dva oddělené profily ve stejné verzi Chromium na Windows. */
async function verify() {
  const desktop = await openEditor(false);
  const web = new BrowserWindow({
    show: false,
    webPreferences: {
      partition: "reference061",
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  const errors: string[] = [];
  for (const win of [desktop, web]) {
    win.webContents.setBackgroundThrottling(false);
    win.webContents.debugger.attach();
    win.webContents.on("console-message", (details) => {
      if (details.message.includes("Uncaught")) errors.push(details.message);
    });
  }
  await web.loadFile(resolve("dist/reference061/index.html"));
  for (const width of [1280, 1024]) {
    for (const theme of ["graphite", "light"]) {
      for (const scene of scenes) {
        const id = scene + "-" + width + "-" + theme;
        const a = await capture(web, width, theme, scene, id + "-web");
        const b = await capture(desktop, width, theme, scene, id + "-desktop");
        assert.deepEqual(a.state, b.state, id + " layout or geometry");
        let changed = 0;
        for (let i = 0; i < a.bitmap.length; i += 4)
          if (a.bitmap.readUInt32LE(i) !== b.bitmap.readUInt32LE(i)) changed++;
        console.log(
          "VISUAL",
          id,
          "pixels changed",
          changed,
          "controls",
          b.state.controls,
          "drawing width",
          b.state.art,
        );
        if (changed) errors.push(id + " changed pixels " + changed);
      }
    }
  }
  assert.deepEqual(errors, []);
  console.log("VISUAL OK");
}
const timer = setTimeout(() => app.exit(2), 120000);
void verify()
  .then(() => {
    clearTimeout(timer);
    app.exit(0);
  })
  .catch((err: unknown) => {
    console.error(err);
    app.exit(1);
  });
