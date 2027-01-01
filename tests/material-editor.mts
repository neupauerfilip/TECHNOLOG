import assert from "node:assert/strict";
import { chromium } from "playwright";
import { renderEditor } from "../src/app/material-editor.mts";
import { csEditor, enEditor } from "../src/i18n/material-editor.mts";
import { csMaterial, enMaterial } from "../src/i18n/material.mts";
import { csSources, enSources } from "../src/i18n/library.mts";
import {
  materialUnits,
  validateMaterialInput,
  type MaterialCard,
} from "../src/core/material.mts";

const card: MaterialCard = {
  name: "Zkušební plech · TEST 01",
  designations: [{ system: "TEST", code: "Syntetická data" }],
  records: [
    {
      property: "Rm",
      unit: "MPa",
      value: { kind: "guaranteed", min: 300, max: 400 },
      scope: {
        state: "Test A",
        form: "Plech",
        size: {
          kind: "thickness",
          lower: { mm: 1, inclusive: false },
          upper: { mm: 3, inclusive: true },
        },
      },
      source: {
        id: "personal:test",
        revision: 1,
        location: "Tabulka 1 · testovací údaje",
      },
    },
    {
      property: "ReH",
      unit: "MPa",
      value: { kind: "guaranteed", min: 200, max: null },
      scope: {},
      source: null,
    },
    {
      property: "shearStrength",
      unit: "MPa",
      value: { kind: "experimental", amount: 240 },
      scope: {},
      source: null,
    },
    {
      property: "A",
      unit: "%",
      value: { kind: "typical", amount: 22.5 },
      scope: { gauge: "50 mm" },
      source: null,
    },
    {
      property: "density",
      unit: "kg/m³",
      value: { kind: "indicative", amount: 7500 },
      scope: { temperatureC: 0 },
      source: null,
    },
  ],
};
const refs = [
  { id: "personal:test", revision: 2, code: "TEST", title: "Nová revize" },
  { id: "personal:test", revision: 1, code: "TEST", title: "Ukázka zdroje" },
];
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || chromium.executablePath(),
});
try {
  for (const width of [1100, 390, 820]) {
    const en = width === 820;
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      colorScheme: en ? "light" : "dark",
    });
    page.setDefaultTimeout(4000);
    const e = en ? enEditor : csEditor;
    const args = [
      en ? null : card,
      refs,
      materialUnits,
      en ? enMaterial : csMaterial,
      en ? enSources : csSources,
      e,
      en ? "en" : "cs",
    ]
      .map((x) => JSON.stringify(x))
      .join(",");
    await page.evaluate(
      `window.nextMaterial=(${renderEditor.toString()})(${args});window.pending=window.nextMaterial();void 0`,
    );
    const field = (key: string) => page.locator('[name="' + key + '"]:visible');
    const save = page.locator("button[type=submit]");
    assert.ok(await page.evaluate("document.body.scrollWidth <= innerWidth"));
    if (!en) {
      if (process.env.MATERIAL_PREVIEW)
        await page.screenshot({
          path: process.env.MATERIAL_PREVIEW + "-editor-" + width + ".png",
          fullPage: true,
        });
      await field("min").fill("450");
      await save.click();
      assert.equal(await page.locator("output").textContent(), e.error);
      await field("min").fill("300");
      await save.click();
      assert.deepEqual(await page.evaluate("window.pending"), card);
      await page.evaluate(
        "window.pending=window.nextMaterial('Conflict',true);void 0",
      );
      assert.equal(await save.innerText(), csSources.saveCopy);
      await field("name").fill("Kopie");
    } else {
      await field("name").fill("TEST");
      await page.getByText(e.mark).click();
      await field("system").fill("TEST");
      await field("code").fill("ABC");
    }
    await page.getByText(e.addRow).click();
    await field("property").selectOption("A");
    await field("amount").fill("12,5");
    await save.click();
    assert.equal(await page.locator("output").textContent(), e.invalid);
    await field("gauge").fill("50 mm");
    await field("filter").fill("nova");
    await field("source").selectOption("0");
    await field("location").fill("TEST");
    await save.click();
    const result = (await page.evaluate("window.pending")) as MaterialCard;
    validateMaterialInput(result);
    assert.equal(result.records.at(-1)?.source?.revision, 2);
    assert.deepEqual(result.records.at(-1)?.value, {
      kind: "indicative",
      amount: 12.5,
    });
    await page.evaluate("window.pending=window.nextMaterial();void 0");
    page.on("dialog", (d) => d.accept());
    await page.locator("article:visible button").first().click();
    assert.equal(await page.locator("nav button").count(), en ? 0 : 5);
    await page.keyboard.press("Escape");
    assert.equal(await page.evaluate("window.pending"), null);
    await page.close();
  }
  console.log(
    "MATERIAL EDITOR OK · edit, add, remove, source revision, conflict, cancel, CS/EN, 390/820/1100",
  );
} finally {
  await browser.close();
}
