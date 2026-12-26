const { chromium } = require("playwright");
const server = require("http")
  .createServer((req, res) => {
    const path = req.url.slice(1);
    if (!/^(vendor\/)?[\w.-]+$/.test(path) || !path.includes("."))
      return res.end();
    require("fs").readFile(__dirname + "/" + path, (err, data) =>
      res.end(data),
    );
  })
  .listen(8412, "127.0.0.1");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  });
  const p = await b.newPage();
  p.on("pageerror", (e) => {
    throw e;
  });
  p.on("dialog", (d) => {
    console.log(d.message());
    d.accept();
  });
  await p.goto("http://127.0.0.1:8412/index.html");
  await p.evaluate(() => go(1));
  await p.screenshot({ path: "/tmp/editor.png", fullPage: true });
  await p.evaluate(() => go(0));
  await p.evaluate(() => {
    for (let i of [1, 2, 4, 5, 0]) go(i);
  });
  await p
    .locator('input[accept*="dxf"]')
    .setInputFiles(
      __dirname +
        "/node_modules/occt-import-js/test/testfiles/cube-units/cube-mm.step",
    );
  await p.waitForFunction(() => G.name === "cube-mm.step" && net() === 1000000);
  console.log(await p.evaluate(() => [G.name, net(), validPlan()]));
  const assert = require("node:assert/strict");
  const input = p.locator('input[accept*="dxf"]');
  await input.setInputFiles(
    __dirname +
      "/node_modules/occt-import-js/test/testfiles/cube-10x10mm/Cube 10x10.igs",
  );
  await p.waitForFunction(
    () => G.name === "Cube 10x10.igs" && Math.abs(net() - 100) < 0.001,
  );
  console.log(await p.evaluate(() => G.name));
  const dxf =
    "0\nSECTION\n2\nENTITIES\n0\nLWPOLYLINE\n70\n1\n10\n0\n20\n0\n10\n60\n20\n0\n10\n60\n20\n40\n10\n0\n20\n40\n0\nCIRCLE\n10\n10\n20\n10\n40\n4\n0\nENDSEC\n0\nEOF";
  await input.setInputFiles({
    name: "test.dxf",
    mimeType: "text/plain",
    buffer: Buffer.from(dxf),
  });
  await p.waitForFunction(() => G.name === "test.dxf");
  assert.equal(await p.evaluate(() => G.holes.length), 1);
  await p.evaluate(() => go(1));
  const click = (label) =>
    p.getByText(label, { exact: true }).first().click({ timeout: 1800 });
  await click(
    "Jedna řada · " + (await p.evaluate(() => f(score(variants[0])))) + " %",
  );
  await click("+ Kopie");
  assert.equal(await p.evaluate(() => manual.parts.length), 2);
  await click("↶ Zpět");
  assert.equal(await p.evaluate(() => manual.parts.length), 1);
  await click("↷ Znovu");
  await click("Zamknout");
  assert(await p.locator("#num-x").isDisabled());
  await click("Odemknout");
  const rect = await p.locator('[data-part="1"]').first().boundingBox();
  await p.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await p.mouse.down();
  await p.mouse.move(rect.x + rect.width / 2 - 50, rect.y + rect.height / 2);
  await p.mouse.up();
  assert(await p.evaluate(() => validPlan().length > 0));
  await click("↶ Zpět");
  assert.equal(await p.evaluate(() => validPlan().length), 0);
  const wait = p.waitForEvent("download");
  await click("Uložit projekt");
  const path = await (await wait).path();
  await click("Odebrat");
  await p.evaluate(() => go(0));
  await p.locator('input[accept*="tech"]').setInputFiles(path);
  await p.waitForFunction(() => manual.parts.length === 2);
  await p.evaluate(() => go(1));
  await p.setViewportSize({ width: 390, height: 844 });
  console.log(
    await p.evaluate(() => [
      document.body.scrollWidth,
      $("content").scrollWidth,
      $("content").clientWidth,
    ]),
  );
  console.log("PASS");
  await b.close();
  server.close();
})().catch((e) => {
  console.log(e);
  process.exit(1);
});
