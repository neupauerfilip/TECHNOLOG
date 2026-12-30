import { _electron as electron } from "playwright";
import assert from "node:assert/strict";
import { join, resolve } from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { selectBuild } from "./integrity.mts";
const candidate = process.argv[2];
if (!candidate) throw Error("Missing test directory");
const restore = process.argv[3] === "restore";
const fallback = process.argv[5];
const expected = restore ? process.argv[4] : "0.0.1";
const reference = (version: string | undefined) => {
  if (version !== "0.0.1" && version !== "0.0.2")
    throw new Error("Unknown version");
  return readFileSync("dist/reference-" + version + ".json", "utf8");
};
const folder = await selectBuild([
  { folder: candidate, reference: reference(fallback ? "0.0.2" : expected) },
  ...(fallback ? [{ folder: fallback, reference: reference("0.0.1") }] : []),
]);
if (fallback) {
  assert.notEqual(candidate, fallback);
  assert.equal(folder, fallback, "Damaged installation was not rejected");
  console.log("CORRUPT BUILD REJECTED BEFORE LAUNCH");
}
const root = join(folder, "resources", "app");
for (const file of [
  "docs",
  "tests",
  "dist/tests",
  ".git",
  "node_modules/playwright",
])
  assert(!existsSync(join(root, file)), file);
const client = await electron.launch({
  executablePath: join(folder, "TECHNOLOG.exe"),
  args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost"],
  timeout: 30000,
});
try {
  const page = await client.firstWindow();
  page.setDefaultTimeout(20000);
  page.on("pageerror", (error) => console.error(error.message));
  page.on("dialog", (dialog) => {
    console.log(dialog.message().slice(0, 200));
    void dialog.accept();
  });
  await client.context().setOffline(true);
  await page.waitForURL("technolog://app/index.html");
  assert.equal(await client.evaluate(({ app }) => app.isPackaged), true);
  assert.equal(await client.evaluate(({ app }) => app.getVersion()), expected);
  await page.reload();
  assert.equal(await page.evaluate(() => navigator.onLine), false);
  await page.evaluate(
    "if(guided)document.getElementById('mode').click();go(0)",
  );
  if (restore) {
    await page.evaluate("showRecent()");
    const saved = page
      .locator("#recent button")
      .filter({ hasText: "STEP integration" });
    await saved.first().waitFor({ state: "attached" });
    await saved.first().dispatchEvent("click");
  } else {
    await page
      .locator("label.upload input")
      .setInputFiles(
        resolve(
          "node_modules/occt-import-js/test/testfiles/cube-units/cube-mm.step",
        ),
      );
    await page.locator("dialog[open] button[value=select]").click();
  }
  await page.locator("#measureStep").click();
  await page.locator("#solidMeasures").filter({ hasText: "Povrch" }).waitFor();
  assert.equal(
    (await page.locator("#solidMeasures").innerText()).replace(/\s/g, ""),
    "Povrch6000000mm²·Objem1000000000mm³·Těžištětělesapřistejnéhustotě(X,Y,Z)=(500;500;500)mm",
  );
  if (restore) {
    assert.equal(await page.evaluate("opts.title"), "STEP integration");
    console.log("RESTORED STEP OK");
  } else {
    await page.evaluate("opts.title='STEP integration';persistDraft()");
    assert.match(await page.evaluate<string>("lastSaved"), /Místní kopie/);
    console.log("INSTALLED STEP OK");
  }
} finally {
  await client.close();
}
