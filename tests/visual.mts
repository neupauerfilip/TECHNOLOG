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
  // Celostránkový snímek nezahrnuje posuvník. Měřit text v totožné šířce.
  await cdp.sendCommand("Emulation.setScrollbarsHidden", { hidden: true });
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
  type Rect = { left: number; top: number; right: number; bottom: number };
  const regions: Rect[] = [];
  if (scene === "cycle") {
    const review: {
      overlap: boolean;
      ratio: number;
      labels: string[];
      boxes: Rect[];
    } = await page.executeJavaScript(`(()=>{
     const labels=[...document.querySelectorAll("#cycle text")].filter(t=>/^D[0-9]/.test(t.textContent));
     const boxes=labels.map(t=>t.getBoundingClientRect());
     const overlap=boxes.some((a,i)=>boxes.slice(i+1).some(b=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom));
     const warning=document.querySelector("small.attention");
     const style=getComputedStyle(warning);
     const lum=rgb=>rgb.match(/[0-9]+/g).slice(0,3).reduce((sum,n,i)=>{
      const v=n/255;
      return sum+[0.2126,0.7152,0.0722][i]*(v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);
     },0);
     const a=lum(style.color),b=lum(style.backgroundColor);
     const range=document.createRange();
     range.selectNodeContents(warning);
     const changed=[...document.querySelectorAll("#cycle text")].filter(t=>/^(D3|Zasunutý)/.test(t.textContent));
     return {overlap,ratio:(Math.max(a,b)+0.05)/(Math.min(a,b)+0.05),labels:labels.map(t=>t.textContent),
       boxes:[...changed.map(t=>t.getBoundingClientRect()),range.getBoundingClientRect()].map(r=>r.toJSON())};
    })()`);
    if (name.endsWith("-desktop")) {
      assert.deepEqual(review.labels, ["D1", "D2", "D3 · Zasunutý"]);
      assert.equal(review.overlap, false);
      assert.ok(review.ratio >= 4.5);
      console.log("LABELS OK", name, review.ratio);
    }
    regions.push(...review.boxes);
  }
  return { state, bitmap: image.toBitmap(), regions };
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
        // Povolit jen změny uvnitř původních a nových hranic opravených textů.
        const areas = [...a.regions, ...b.regions];
        let changed = 0;
        for (let i = 0; i < a.bitmap.length; i += 4)
          if (a.bitmap.readUInt32LE(i) !== b.bitmap.readUInt32LE(i)) {
            const x = (i / 4) % width,
              y = Math.floor(i / 4 / width);
            if (
              !areas.some(
                (r) =>
                  x >= r.left - 4 &&
                  x <= r.right + 4 &&
                  y >= r.top - 4 &&
                  y <= r.bottom + 4,
              )
            )
              changed++;
          }
        console.log(
          "VISUAL",
          id,
          "unexpected pixels",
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
