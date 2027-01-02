import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright";

const root = resolve(import.meta.dirname, "..");
const browser = process.env.CHROMIUM || chromium.executablePath();
const modelDir = join(root, "node_modules/occt-import-js/test/testfiles");
for (const path of [
  browser,
  join(modelDir, "cube-units/cube-mm.step"),
  join(modelDir, "cube-10x10mm/Cube 10x10.igs"),
]) {
  if (!existsSync(path))
    throw new Error(`Chybí soubor ${path}. Viz TESTING.md.`);
}

const output = mkdtempSync(join(tmpdir(), "technolog-"));
console.log(process.platform, process.arch, process.version, browser, output);
const project = process.argv[2]
  ? resolve(process.argv[2])
  : join(output, "Referencni-032.tech");

/**
 * Spustí jednu sadu v odděleném procesu nad společnou pracovní kopií.
 * @param file - Název skriptu v kořeni projektu.
 * @param args - Argumenty předané bez interpretace příkazovým řádkem.
 * @returns Po úspěchu předá řízení další sadě.
 * @throws Při chybě procesu nebo neúspěšném testu zastaví celou kontrolu.
 * @remarks Sady sdílejí lokální porty a referenční projekt vzniká v test.cjs.
 */
function run(file: string, ...args: string[]): void {
  console.log(file);
  execFileSync(process.execPath, [file, ...args], {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, CHROMIUM: browser, TECHNOLOG_TEST_DIR: output },
  });
}

run("build-offline.cjs", "--check");
run("test.cjs");
run("tests/reference-results.mts");
run("tests/material-view.mts");
run("tests/material-editor.mts");
run("tests/material-browser.mts");
const suites = readdirSync(root)
  .filter((name) => /^test-.*\.cjs$/.test(name))
  .sort();
for (const suite of suites) {
  if (suite === "test-guided.cjs") run(suite, project);
  else run(suite);
}
console.log(`Prošlo sad: ${1 + suites.length}`);
