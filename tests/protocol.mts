import assert from "node:assert/strict";
import { quantity, type Quantity } from "../src/core/units.mts";
import {
  GeometrySession,
  request,
  maxStepBytes,
} from "../src/geometry/protocol.mts";

// @ts-expect-error Po překladu se mm² nesmějí přiřadit délce.
const wrong: Quantity<"mm"> = quantity(10, "mm2");
assert.equal(wrong, 10);
assert.throws(() => quantity(Number.NaN, "mm"));
assert.throws(() => quantity(-1, "mm3"));
const bytes = new TextEncoder().encode("ISO-10303-21;\nEND-ISO-10303-21;");
const s = new GeometrySession();
assert.throws(() => s.begin(-1, bytes));
assert.throws(() => s.begin(0, bytes.subarray(0, 15)));
assert.throws(() => s.begin(0, new Uint8Array(maxStepBytes + 1)));
const first = s.begin(0, bytes);
assert.throws(() => request({ ...first, version: 2 }));
const second = s.begin(0, bytes);
const result = { area: 3, volume: 2, center: { x: -2, y: 0, z: 1 } };
const answer = { version: 1, id: second.id, revision: 0, units: "mm", result };
assert.equal(s.accept({ ...answer, id: first.id }, 0), null);
assert.throws(() => s.accept({ ...answer, version: 2 }, 0));
assert.throws(() => s.accept({ ...answer, units: "in" }, 0));
assert.throws(() =>
  s.accept({ ...answer, result: { ...result, volume: 0 } }, 0),
);
assert.throws(() =>
  s.accept({ ...answer, result: { ...result, center: { x: Infinity } } }, 0),
);
assert.deepEqual(s.accept(answer, 0), result);
assert.equal(s.accept(answer, 0), null);
const third = s.begin(1, bytes);
assert.equal(s.accept({ ...answer, ...third }, 2), null);
assert.equal(s.accept({ ...answer, ...third }, 1), null);
const last = s.begin(3, bytes);
s.cancel();
assert.equal(s.accept({ ...answer, ...last }, 3), null);
console.log("PROTOCOL OK");
