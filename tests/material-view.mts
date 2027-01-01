import assert from "node:assert/strict";
import { chromium } from "playwright";
import { renderMaterial } from "../src/app/material-card.mts";
import { csMaterial, enMaterial } from "../src/i18n/material.mts";
import { csSources, enSources } from "../src/i18n/library.mts";
import type { MaterialDetail } from "../src/storage/material.mts";
import { validateMaterial } from "../src/core/material.mts";

const scope = {
  form: "Plech",
  state: "Test A",
  temperatureC: 20,
  size: {
    kind: "thickness" as const,
    lower: { mm: 1, inclusive: false },
    upper: { mm: 3, inclusive: true },
  },
};
const source = { id: "personal:test", revision: 1, location: "Tabulka 1" };
const detail: MaterialDetail = {
  revision: 2,
  card: {
    name: "Zkušební plech · TEST 01",
    designations: [
      { system: "Syntetická data", code: "· Nepoužívat pro výpočty" },
    ],
    records: [
      {
        property: "Rm",
        unit: "MPa",
        scope,
        value: { kind: "guaranteed", min: 300, max: 400 },
        source,
      },
      {
        property: "ReH",
        unit: "MPa",
        scope,
        value: { kind: "guaranteed", min: 200, max: null },
        source,
      },
      {
        property: "shearStrength",
        unit: "MPa",
        scope,
        value: { kind: "experimental", amount: 240 },
        source,
      },
      {
        property: "A",
        unit: "%",
        scope: { ...scope, gauge: "50 mm" },
        value: { kind: "typical", amount: 22.5 },
        source,
      },
      {
        property: "Z",
        unit: "%",
        scope,
        value: { kind: "indicative", amount: 35 },
        source: null,
      },
      {
        property: "E",
        unit: "MPa",
        scope,
        value: { kind: "model", amount: 190000 },
        source,
      },
      {
        property: "density",
        unit: "kg/m³",
        scope,
        value: { kind: "typical", amount: 7500 },
        source,
      },
    ],
  },
  sources: [],
};
validateMaterial(detail.card);
detail.sources = detail.card.records.map((r) =>
  r.source
    ? {
        status: "found",
        code: "TEST",
        title: "Ukázka zdroje",
        edition: null,
        year: null,
        verification: "unprocessed",
      }
    : { status: "unreferenced" },
);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || chromium.executablePath(),
});
try {
  for (const width of [1100, 390, 820]) {
    const en = width === 820;
    const page = await browser.newPage({
      viewport: { width, height: width === 390 ? 850 : 720 },
      colorScheme: en ? "light" : "dark",
    });
    const args = [
      detail,
      en ? enMaterial : csMaterial,
      en ? enSources : csSources,
      en ? "en" : "cs",
    ]
      .map((x) => JSON.stringify(x))
      .join(",");
    await page.evaluate(
      `window.closedCard=(${renderMaterial.toString()})(${args});void 0`,
    );
    const rows = page.locator("section button");
    assert.equal(await rows.count(), 7);
    assert.match(await page.locator("aside").innerText(), /300 – 400 MPa/);
    assert.ok(await page.evaluate("document.body.scrollWidth <= innerWidth"));
    if (process.env.MATERIAL_PREVIEW && !en)
      await page.screenshot({
        path: process.env.MATERIAL_PREVIEW + "-" + width + ".png",
        fullPage: true,
      });
    await rows.nth(3).click();
    const value = await page.locator("aside").innerText();
    assert.ok(
      value.includes(en ? "22.5 %" : "22,5 %") && value.includes("50 mm"),
    );
    await rows.nth(4).click();
    assert.ok(
      (await page.locator("aside").innerText()).includes(
        en ? enMaterial.unreferenced : csMaterial.unreferenced,
      ),
    );
    await page.keyboard.press("Escape");
    await page.evaluate("window.closedCard");
    await page.close();
  }
  console.log("MATERIAL VIEW OK · 1100, 390, 820 · CS, EN");
} finally {
  await browser.close();
}
