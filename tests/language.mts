import assert from "node:assert/strict";
import { cs, en } from "../src/i18n/desktop.mts";
assert.deepEqual(Object.keys(cs).sort(), Object.keys(en).sort());
for (const messages of [cs, en]) {
  for (const value of Object.values(messages)) assert.ok(value.trim());
  assert.match(messages.example, /600 mm²/);
  assert.match(messages.example, /1[ ,]000 mm³/);
  assert.match(messages.method, /5\.31\.0/);
}
console.log("LANGUAGE OK");
