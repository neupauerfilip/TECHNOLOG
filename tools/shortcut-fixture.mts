import { cpSync, writeFileSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { inventory } from "./integrity.mts";

/**
 * Vytvoří samostatnou kopii až po sestavení instalátoru. Původní editor,
 * instalátor i výrobní manifest zůstávají beze změny.
 * @param root - Nová pracovní složka testovacího spouštěče.
 * @throws Při neshodě se vstupním sestavením nebo chybě zápisu.
 */
async function prepare(root: string): Promise<void> {
  const files = join(root, "app");
  cpSync("dist/windows", files, {
    recursive: true,
    errorOnExist: true,
    force: false,
  });
  if (
    (await inventory(files)) !==
    readFileSync("dist/reference-0.0.2.json", "utf8")
  )
    throw new Error("Unexpected input for failure test");
  const log = JSON.stringify(resolve("dist/shortcut-pids.txt"));
  const control = JSON.stringify(resolve("dist/shortcut-case.txt"));
  const file = join(files, "resources/app/dist/src/desktop/main.mjs");
  writeFileSync(
    file,
    `
import {app} from "electron";
import {appendFileSync,readFileSync} from "node:fs";
import {openEditor} from "./window.mjs";
void openEditor(false).then(()=>{
  const mode=readFileSync(${control},"utf8").trim();
  appendFileSync(${log},String(process.pid)+" "+mode+"\\n");
  if(mode==="hang") Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,90000);
  app.exit(mode==="hang"?72:71);
}).catch(()=>app.exit(73));
`,
  );
  writeFileSync("dist/reference-probe.json", await inventory(files), {
    flag: "wx",
  });
}
await prepare("dist/shortcut-probe");
