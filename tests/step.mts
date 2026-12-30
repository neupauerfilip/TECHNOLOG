import { OcctKernel } from "occt-wasm";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { measureStep } from "../src/geometry/step.mts";
import { GeometrySession } from "../src/geometry/protocol.mts";
const session = new GeometrySession();
for (const unit of ["mm", "m", "in"]) {
  const step = readFileSync(
    new URL(
      "../node_modules/occt-import-js/test/testfiles/cube-units/cube-" +
        unit +
        ".step",
      import.meta.url,
    ),
  );
  const result = session.accept(await measureStep(session.begin(0, step)), 0);
  assert(result);
  assert(Math.abs(result.area - 6e6) < 1e-5);
  assert(Math.abs(result.volume - 1e9) < 1e-3);
  for (const axis of Object.values(result.center))
    assert(Math.abs(axis - 500) < 1e-8);
}
console.log("STEP UNITS OK");
const kernel = await OcctKernel.init();
try {
  const cube = kernel.makeBox(1, 1, 1);
  const assembly = kernel.makeCompound([cube, kernel.translate(cube, 2, 0, 0)]);
  const bytes = new TextEncoder().encode(kernel.exportStep(assembly));
  await assert.rejects(
    measureStep(session.begin(0, bytes)),
    /NOT_SINGLE_SOLID/,
  );
} finally {
  kernel[Symbol.dispose]();
}
console.log("ASSEMBLY REJECTED");
