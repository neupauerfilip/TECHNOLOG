import assert from "node:assert/strict";
import { GeometryHistory } from "../src/app/geometry-history.mts";
import { quantity } from "../src/core/units.mts";
const history = new GeometryHistory();
const value = {
  area: quantity(6, "mm2"),
  volume: quantity(1, "mm3"),
  center: {
    x: quantity(0.5, "mm"),
    y: quantity(0.5, "mm"),
    z: quantity(0.5, "mm"),
  },
};
assert.throws(() => history.begin("target", " "));
const target = history.begin("target", "drawing");
assert(history.confirm(target, value));
assert(!history.confirm(target, value));
value.center.x = quantity(10, "mm");
assert.equal(history.state.target?.measures.center.x, 0.5);
const blank = history.begin("current", "stock");
assert(history.confirm(blank, value));
const original = history.state;
const stale = history.begin("current", "draft");
assert.deepEqual(history.state, original);
assert(history.move("undo"));
const undone = history.state;
assert.equal(undone.current, null);
assert(history.move("redo"));
assert(history.revision > stale.revision);
assert(!history.confirm(stale, value));
assert.deepEqual(history.state, original);
assert(history.move("undo"));
const discard = history.begin("current", "discard");
history.cancel();
assert(!history.confirm(discard, value));
assert(history.move("redo"));
assert(history.move("undo"));
assert(history.confirm(history.begin("current", "other"), value));
assert(!history.move("redo"));
assert.equal(history.state.target?.source, "drawing");
assert.equal(history.state.current?.source, "other");
for (let i = 0; i < 65; i++)
  assert(history.confirm(history.begin("current", String(i)), value));
for (let i = 0; i < 60; i++) assert(history.move("undo"));
assert(!history.move("undo"));
assert.equal(history.state.current?.source, "4");
console.log("HISTORY OK");
