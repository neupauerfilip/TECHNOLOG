import assert from "node:assert/strict";
import { quantity } from "../src/core/units.mts";
import {
  measurementReport,
  renderMeasurement,
} from "../src/exports/measurement.mts";
const values = {
  area: quantity(600, "mm2"),
  volume: quantity(1000, "mm3"),
  center: {
    x: quantity(-0.123456789123, "mm"),
    y: quantity(5, "mm"),
    z: quantity(5, "mm"),
  },
};
const snapshot = measurementReport("díl.step", values);
values.center.x = quantity(7, "mm");
assert.equal(snapshot.values.center.x, -0.123456789123);
assert.ok(Object.isFrozen(snapshot.values.center));
const cs = renderMeasurement(snapshot, "cs");
const en = renderMeasurement(snapshot, "en");
assert.equal(cs.source, "díl.step");
assert.equal(en.method, cs.method);
assert.match(cs.lines.join(" "), /Povrch 600 mm².*Objem.*mm³.*-0,123456789/);
assert.match(
  en.lines.join(" "),
  /Surface area 600 mm².*Volume 1,000 mm³.*-0.123456789/,
);
assert.deepEqual(renderMeasurement(snapshot, "cs"), cs);
console.log("REPORT OK");
