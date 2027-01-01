import assert from "node:assert/strict";
import { chromium } from "playwright";
import { renderSearch } from "../src/app/reference-results.mts";
import { fold, personalCitation, searchTerms } from "../src/core/library.mts";
import { cs, csSources } from "../src/i18n/library.mts";

const rows = Array.from({ length: 5000 }, (_, i) => {
  const r = personalCitation({
    code: "TEST-" + i,
    title: "Příručka pro zpracování plechu " + i,
    publisher: "Škola",
    year: "2020",
    edition: "1",
    area: i % 3 ? "04" : "01",
    url: "",
  });
  return {
    code: r.code,
    title: r.title,
    edition: r.edition,
    publisher: r.publisher,
    year: r.year,
    areas: r.areas,
    revision: 1,
    id: "personal:" + i,
    terms: searchTerms(r),
  };
});
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || chromium.executablePath(),
});
try {
  for (const width of [820, 370]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 820 ? 610 : 380 },
    });
    const args = [csSources, cs, "cs", rows]
      .map((v) => JSON.stringify(v))
      .join(",");
    await page.evaluate(
      `window.pick=(${renderSearch.toString()})(${args},${fold.toString()});void 0`,
    );
    const list = page.locator("main button");
    assert.equal(await list.count(), 50);
    assert.ok(await page.evaluate("document.body.scrollWidth <= innerWidth"));
    await page.getByRole("button", { name: csSources.pageNext }).click();
    const focus = async (i: number) =>
      assert.ok(
        (await page.locator("main button:focus strong").innerText()).startsWith(
          "TEST-" + i + " ·",
        ),
      );
    await focus(50);
    for (const [key, i] of [
      ["ArrowUp", 49],
      ["ArrowDown", 50],
      ["PageDown", 100],
      ["PageUp", 50],
      ["Home", 0],
      ["End", 4999],
    ] as const) {
      await page.keyboard.press(key);
      await focus(i);
    }
    await page.locator("select").selectOption("01");
    assert.equal(await page.locator("nav output").innerText(), "1 / 34");
    const query = page.locator("input");
    await query.fill("prirucka");
    await query.press("ArrowDown");
    await page.keyboard.press("End");
    await focus(4998);
    assert.equal(await list.count(), 17);
    if (width === 820) await page.keyboard.press("Enter");
    else {
      await query.fill("nenalezeno");
      assert.equal(await list.count(), 0);
      assert.ok(await page.locator("nav").isHidden());
      await page.locator("header button").click();
      await page.getByRole("button", { name: csSources.pageNext }).click();
      await list.nth(1).click();
    }
    assert.equal(await page.evaluate("window.pick"), width === 820 ? 4998 : 51);
    await page.close();
  }
  console.log("REFERENCE PAGING OK · 5000, 820/370 px");
} finally {
  await browser.close();
}
