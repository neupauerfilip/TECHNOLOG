import assert from "node:assert/strict";
import { chromium } from "playwright";
import { renderCatalog } from "../src/app/material-browser.mts";
import { csBrowser, enBrowser } from "../src/i18n/material-browser.mts";
import { csSources, enSources } from "../src/i18n/library.mts";
import { csMaterial, enMaterial } from "../src/i18n/material.mts";
import { csEditor, enEditor } from "../src/i18n/material-editor.mts";
import { fold } from "../src/core/library.mts";
import type { MaterialSummary } from "../src/storage/material.mts";
const names = [
  "Hliníkový plech",
  "Konstrukční ocel",
  "Měděný pás",
  "Nerezová ocel",
  "Nástrojová ocel",
  "Ocelový plech",
  "Pružinová ocel",
  "Slitina mědi",
];
const rows: MaterialSummary[] = Array.from({ length: 5000 }, (_, i) => ({
  id: "personal:test" + i,
  revision: (i % 4) + 1,
  created: "2027-01-01 11:00:00",
  name: (names[i % 8] ?? "") + " · TEST " + (Math.floor(i / 8) + 1),
  designations: [
    {
      system: i % 2 ? "EN" : "ČSN",
      code: "TEST " + String(i + 1).padStart(4, "0"),
    },
  ],
  properties: i % 3 ? ["Rm", "E"] : ["Rm", "shearStrength"],
}));
rows[4998]!.name = rows[0]!.name;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || chromium.executablePath(),
});
try {
  for (const width of [1010, 390, 820]) {
    const en = width === 820;
    const page = await browser.newPage({
      viewport: { width, height: 760 },
      colorScheme: en ? "light" : "dark",
    });
    page.setDefaultTimeout(4000);
    const args = [
      rows,
      en ? enMaterial : csMaterial,
      en ? enSources : csSources,
      en ? enBrowser : csBrowser,
      en ? enEditor.add : csEditor.add,
      en ? "en" : "cs",
    ]
      .map((x) => JSON.stringify(x))
      .join(",");
    const start = async (data?: MaterialSummary[] | null) =>
      page.evaluate(
        `window.pending=window.nextCatalog(${JSON.stringify(data) ?? ""});void 0`,
      );
    await page.evaluate(
      `window.nextCatalog=(${renderCatalog.toString()})(${args},${fold.toString()});void 0`,
    );
    await start();
    const q = page.locator("input"),
      list = page.locator("article");
    assert.equal(await list.count(), 50);
    assert.ok(await page.evaluate("document.body.scrollWidth <= innerWidth"));
    const snap = async (key: string) => {
      if (!en && process.env.MATERIAL_PREVIEW)
        await page.screenshot({
          path: process.env.MATERIAL_PREVIEW + "-" + key + "-" + width + ".png",
        });
    };
    await snap("knihovna");
    await q.fill("csn test4999");
    assert.equal(await list.count(), 1);
    await q.press("Enter");
    assert.deepEqual(await page.evaluate("window.pending"), {
      kind: "open",
      index: 4998,
    });
    await start();
    await q.fill("hlinikovy");
    await page.locator("select").first().selectOption("en");
    assert.equal(await list.count(), 0);
    await page.locator("select").first().selectOption("csn");
    await page.locator("select").last().selectOption("shearStrength");
    await q.press("ArrowDown");
    await page.keyboard.press("End");
    assert.ok(
      (await page.locator("article button:focus").innerText()).includes("4999"),
    );
    const position = await page.locator("nav output").innerText();
    await list.last().locator("button").last().click();
    assert.deepEqual(await page.evaluate("window.pending"), {
      kind: "history",
      index: 4998,
    });
    const selected = rows[4998]!;
    await start([
      selected,
      { ...selected, revision: 2, name: "Plech · TEST 2" },
      { ...selected, revision: 1, name: "Plech · TEST 1" },
    ]);
    assert.equal(await list.count(), 3);
    assert.ok(await q.isHidden());
    assert.ok(await page.evaluate("document.body.scrollWidth <= innerWidth"));
    await snap("historie");
    await list.last().locator("button").click();
    assert.deepEqual(await page.evaluate("window.pending"), {
      kind: "open",
      index: 2,
    });
    await start();
    await page.keyboard.press("Escape");
    assert.deepEqual(await page.evaluate("window.pending"), { kind: "back" });
    await start(null);
    assert.equal(await page.locator("nav output").innerText(), position);
    assert.equal(await q.inputValue(), "hlinikovy");
    await page.locator("form button").click();
    assert.equal(await list.count(), 50);
    await page.locator("section button").click();
    assert.deepEqual(await page.evaluate("window.pending"), { kind: "add" });
    await page.close();
  }
  console.log(
    "MATERIAL BROWSER OK · 5000, aliases, filters, keyboard, history, return, 390/820/1010",
  );
} finally {
  await browser.close();
}
