import { _electron as electron } from "playwright";
import assert from "node:assert/strict";
import { join, resolve } from "node:path";
import { existsSync } from "node:fs";
const folder = process.argv[2];
if (!folder) throw Error("Missing test directory");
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
  executablePath: join(folder, "electron.exe"),
  timeout: 30000,
});
try {
  const page = await client.firstWindow();
  await client.context().setOffline(true);
  await page.waitForURL("technolog://app/index.html");
  assert.equal(await client.evaluate(({ app }) => app.isPackaged), true);
  page.on("dialog", (dialog) => void dialog.accept());
  await page.evaluate(
    "if(guided)document.getElementById('mode').click();go(0)",
  );
  await page
    .locator("label.upload input")
    .setInputFiles(
      resolve(
        "node_modules/occt-import-js/test/testfiles/cube-units/cube-mm.step",
      ),
    );
  await page.locator("dialog[open] button[value=select]").click();
  await page.locator("#measureStep").click();
  await page.locator("#solidMeasures").filter({ hasText: "Povrch" }).waitFor();
  assert.match(
    (await page.locator("#solidMeasures").innerText()).replace(/\s/g, ""),
    /Objem1000000000mm³/,
  );
  console.log("INSTALLED STEP OK");
} finally {
  await client.close();
}
