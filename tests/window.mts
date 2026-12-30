import { app } from "electron";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { openEditor } from "../src/desktop/window.mts";

app.setPath("userData", mkdtempSync(join(tmpdir(), "technolog-window-")));
app.disableHardwareAcceleration();

/**
 * Provede běžný import v okně desktopu, změří původní STEP a ověří nezměněný archiv.
 * @returns Po shodě plochy, výsledku a dat dokončí test.
 * @throws Při chybě okna, ovládání, importu, výsledku či přepisu projektu.
 */
async function verify(): Promise<void> {
  const win = await openEditor(false);
  const page = win.webContents;
  page.on("console-message", (details) =>
    console.log(details.message.slice(0, 200)),
  );
  const cube = readFileSync(
    new URL(
      "../../node_modules/occt-import-js/test/testfiles/cube-units/cube-mm.step",
      import.meta.url,
    ),
  ).toString("base64");
  const output: unknown = await page.executeJavaScript(`(async()=>{
 if(typeof process!=="undefined"||typeof require!=="undefined"||typeof geometryBridge==="undefined")throw Error("BRIDGE");
 window.confirm=()=>true;
 window.alert=message=>{throw Error(message)};
 if(guided)document.getElementById("mode").click();
 go(0);
 const wait=async test=>{for(let i=0;i<500;i++){if(test())return;await new Promise(r=>setTimeout(r,50))}throw Error("WAIT "+document.body.innerText.slice(0,300))};
 const file=new File([Uint8Array.from(atob("${cube}"),c=>c.charCodeAt(0))],"cube-mm.step");
 const imported=importPart(file);
 await wait(()=>document.querySelector("dialog[open] button[value=select]"));
 document.querySelector("dialog[open] button[value=select]").click();
 await imported;
 await wait(()=>document.getElementById("measureStep"));
 const before=JSON.stringify(projectData());
 const help=document.getElementById("stepHelp");
 if(!help||help.open)throw Error("HELP");
 help.querySelector("summary").click();
 help.querySelector(":scope > details > summary").click();
 await wait(()=>help.open&&help.querySelector("details").open&&help.innerText.includes("600 mm²")&&help.innerText.includes("BRepGProp"));
 help.querySelector("summary").click();
 document.getElementById("measureStep").click();
 await wait(()=>document.getElementById("solidMeasures").textContent);
 const result=document.getElementById("solidMeasures").textContent;
 const language=document.getElementById("stepReportLanguage");
 language.closest("details").querySelector("summary").click();
 language.value="en";
 language.dispatchEvent(new Event("change"));
 await wait(()=>document.getElementById("stepReport").innerText.includes("Volume"));
 const preview=document.getElementById("stepReport").innerText;
 if(!preview.includes("Volume 1,000,000,000 mm³")||!preview.includes("cube-mm.step")||!preview.includes("uniform density")||document.getElementById("solidMeasures").textContent!==result)throw Error("LANGUAGE "+preview);
 if(JSON.stringify(projectData())!==before)throw Error("PROJECT_CHANGED");
 return [net(),result.replace(/\\s/g,"")];
 })()`);
  assert.deepEqual(output, [
    1000000,
    "Povrch6000000mm²·Objem1000000000mm³·Těžištětělesapřistejnéhustotě(X,Y,Z)=(500;500;500)mm",
  ]);
  console.log("WINDOW OK", output);
}
const timer = setTimeout(() => {
  console.error("WINDOW TIMEOUT");
  app.exit(2);
}, 90000);
void verify()
  .then(() => {
    clearTimeout(timer);
    app.exit(0);
  })
  .catch((error: unknown) => {
    console.error(error);
    app.exit(1);
  });
