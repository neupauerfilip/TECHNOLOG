import { _electron as electron } from "playwright";
import assert from "node:assert/strict";
import { join, resolve } from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { startVerified } from "./integrity.mts";
import {
  bounded,
  StartupTimeout,
  stopBeforeRetry,
  UnconfirmedExit,
} from "./startup.mts";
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
const scenario = process.argv[6];
const attempts: string[] = [];
const exits: string[] = [];
const timedOut: string[] = [];
const forced: string[] = [];
const builds = [
  { folder: candidate, reference: reference(fallback ? "0.0.2" : expected) },
  ...(fallback ? [{ folder: fallback, reference: reference("0.0.1") }] : []),
];

/**
 * Otevře izolované okno a čeká na ovládání editoru před přístupem k projektu.
 * @param folder - Již zkontrolovaná složka testovací instalace.
 * @returns Spuštěný klient a jeho připravená stránka.
 * @throws Při ukončení procesu nebo nedostupném editoru.
 */
async function launchEditor(folder: string) {
  if (scenario === "timeout" && folder === fallback)
    assert.deepEqual(exits, [candidate]);
  attempts.push(folder);
  const root = join(folder, "resources", "app");
  for (const file of [
    "docs",
    "tests",
    "dist/tests",
    ".git",
    "node_modules/playwright",
  ])
    assert(!existsSync(join(root, file)), file);
  const client = await electron
    .launch({
      executablePath: join(folder, "TECHNOLOG.exe"),
      args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost"],
      timeout: 30000,
    })
    .catch((cause: unknown) => {
      throw new UnconfirmedExit("No process handle", { cause });
    });
  const processHandle = client.process();
  const exited = new Promise<void>((resolve) => {
    if (processHandle.exitCode !== null || processHandle.signalCode !== null)
      resolve();
    else processHandle.once("exit", () => resolve());
  });
  const simulateTimeout = scenario === "timeout" && folder === candidate;
  const prepare = async () => {
    const page = await client.firstWindow({ timeout: 20000 });
    page.setDefaultTimeout(20000);
    page.on("pageerror", (error) => console.error(error.message));
    page.on("dialog", (dialog) => {
      console.log(dialog.message().slice(0, 200));
      void dialog.accept();
    });
    await client.context().setOffline(true);
    await page.waitForURL("technolog://app/index.html");
    if (
      scenario === "both" ||
      (scenario === "candidate" && folder === candidate)
    ) {
      // Ukončit po načtení stránky, ještě před potvrzením připravenosti editoru.
      await page.waitForLoadState("load");
      const child = client.process();
      const closed = new Promise<number | null>((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error("Exit timeout")),
          15000,
        );
        child.once("exit", (code) => {
          clearTimeout(timer);
          resolve(code);
        });
      });
      await client.evaluate(({ app }) => {
        setTimeout(() => app.exit(71), 100);
      });
      const code = await closed;
      console.log(
        "TEST EXIT",
        folder === candidate ? "candidate" : "previous",
        code,
      );
      assert.equal(code, 71);
      exits.push(folder);
      throw new Error("Early exit 71");
    }
    if (simulateTimeout) {
      // Pouze testovací proces. Nezatěžovat CPU a nezasahovat do projektu.
      await client.evaluate(() => {
        setTimeout(() => {
          Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10000);
        }, 50);
      });
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    await bounded(
      client.evaluate(({ app }) => app.whenReady().then(() => true)),
      simulateTimeout ? 800 : 10000,
    );
    await page.locator("#mode").waitFor({ state: "attached" });
    return { client, page, folder };
  };
  try {
    return await bounded(prepare(), 45000);
  } catch (error) {
    if (error instanceof StartupTimeout) timedOut.push(folder);
    else if (!exits.includes(folder)) console.error("START ERROR", error);
    if (!exits.includes(folder)) {
      await stopBeforeRetry(
        {
          close: () => client.close(),
          exited,
          force: () => {
            if (processHandle.kill()) forced.push(folder);
          },
        },
        simulateTimeout ? 500 : 3000,
      );
      exits.push(folder);
    }
    throw error;
  }
}
const run = () => startVerified(builds, launchEditor);
if (scenario === "both") {
  await assert.rejects(run(), AggregateError);
  assert.deepEqual(attempts, [candidate, fallback]);
  assert.deepEqual(exits, attempts);
  console.log("BOTH STARTS FAILED ONCE OK");
} else {
  const { client, page, folder } = await run();
  try {
    if (fallback) {
      assert.notEqual(candidate, fallback);
      assert.equal(folder, fallback);
      if (scenario === "timeout") {
        assert.deepEqual(timedOut, [candidate]);
        assert.deepEqual(forced, [candidate]);
        assert.deepEqual(attempts, [candidate, fallback]);
        assert.deepEqual(exits, [candidate]);
        console.log("START TIMEOUT EXIT CONFIRMED BEFORE FALLBACK");
      } else if (scenario === "candidate") {
        assert.deepEqual(attempts, [candidate, fallback]);
        assert.deepEqual(exits, [candidate]);
        console.log("EARLY EXIT FALLBACK OK");
      } else {
        assert.deepEqual(attempts, [fallback]);
        console.log("CORRUPT BUILD REJECTED BEFORE LAUNCH");
      }
    }
    assert.equal(await client.evaluate(({ app }) => app.isPackaged), true);
    assert.equal(
      await client.evaluate(({ app }) => app.getVersion()),
      expected,
    );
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
    await page
      .locator("#solidMeasures")
      .filter({ hasText: "Povrch" })
      .waitFor();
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
}
