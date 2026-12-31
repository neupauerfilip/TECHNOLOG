import { verifyStorage } from "./sqlite-electron.mts";
import { GeometryHistory } from "../src/app/geometry-history.mts";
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
  await verifyStorage();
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
  const history = new GeometryHistory();
  const target = history.begin("target", "cube");
  const result = await client.measure(
    step,
    target.revision,
    () => history.revision,
  );
  assert(result && Math.abs(result.volume - 1e9) < 1e-3);
  assert(history.confirm(target, result));
  const pendingBlank = history.begin("current", "stock");
  const response = client.measure(
    step,
    pendingBlank.revision,
    () => history.revision,
  );
  assert(history.move("undo"));
  assert(history.move("redo"));
  assert.equal(await response, null);
  assert.equal(history.state.current, null);
  assert.deepEqual(history.state.target?.measures, result);
  console.log("PROCESS OK", JSON.stringify(result));
}
void verify()
  .then(() => app.exit(0))
  .catch((error: unknown) => {
    console.error(error);
    app.exit(1);
  });
