import { app } from "electron";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { GeometryProcess } from "../src/desktop/geometry-process.mts";

/**
 * Ověří odvolání požadavku, starou revizi, selhání importu a obnovu v Electronu.
 * @returns Úspěch po kontrole objemu krychle o hraně 1 m.
 * @throws Při chybě zahájení procesu či odlišné odpovědi.
 */
async function verify(): Promise<void> {
  await app.whenReady();
  const step = new Uint8Array(
    readFileSync(
      new URL(
        "../../node_modules/occt-import-js/test/testfiles/cube-units/cube-in.step",
        import.meta.url,
      ),
    ),
  );
  const client = new GeometryProcess();
  const pending = client.measure(step, 1, () => 1);
  client.cancel();
  assert.equal(await pending, null);
  assert.equal(await client.measure(step, 1, () => 2), null);
  const invalid = new TextEncoder().encode("ISO-10303-21;\nEND-ISO-10303-21;");
  await assert.rejects(
    client.measure(invalid, 2, () => 2),
    /STEP_FAILED|STEP_EXIT|STEP_CRASH/,
  );
  const result = await client.measure(step, 3, () => 3);
  assert(result && Math.abs(result.volume - 1e9) < 1e-3);
  console.log("PROCESS OK", JSON.stringify(result));
}
void verify()
  .then(() => app.exit(0))
  .catch((error: unknown) => {
    console.error(error);
    app.exit(1);
  });
