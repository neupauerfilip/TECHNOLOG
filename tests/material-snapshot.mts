import assert from "node:assert/strict";
import {
  encodeMaterialSnapshot,
  decodeMaterialSnapshot,
  type MaterialSelection,
} from "../src/core/material-snapshot.mts";
import type { MaterialCard, MaterialRecord } from "../src/core/material.mts";
import { personalCitation } from "../src/core/library.mts";

// Syntetické údaje pro ověření mezí. Nesmí vstoupit do výrobních výpočtů.
const ref = personalCitation({
  code: "TEST",
  title: "Původní",
  publisher: "Škola",
  year: "2020",
  edition: "A",
  area: "01",
  url: "https://example.org/private",
});
ref.evidence = "PRIVATE";
ref.distribution = "restricted";
const source = { id: "personal:test", revision: 1, location: "Tab. 1" };
const scope = {
  state: "X",
  temperatureC: 0,
  size: {
    kind: "thickness" as const,
    lower: null,
    upper: { mm: 3, inclusive: true },
  },
};
const rm: MaterialRecord = {
  property: "Rm",
  unit: "MPa",
  value: { kind: "guaranteed", min: 1, max: null },
  scope,
  source,
};
const card: MaterialCard = {
  name: "TEST",
  designations: [{ system: "TEST", code: "A" }],
  records: [
    rm,
    { ...rm, scope: { state: "Y" } },
    {
      property: "Z",
      unit: "%",
      value: { kind: "experimental", amount: 0 },
      scope: {},
      source: { ...source, location: "Tab. 2" },
    },
    {
      property: "E",
      unit: "MPa",
      value: { kind: "model", amount: 20 },
      scope: {},
      source: null,
    },
  ],
};
const selection: MaterialSelection = {
  id: "personal:card",
  revision: 2,
  properties: ["Z", "Rm"],
  query: { state: "X", temperatureC: 0, size: { kind: "thickness", mm: 3 } },
};
const capture = (patch: Partial<MaterialSelection> = {}) =>
  encodeMaterialSnapshot({ ...selection, ...patch }, card, () => ref);
const json = capture();
const result = decodeMaterialSnapshot(json);
assert.deepEqual(result.card.records, [card.records[2], rm]);
assert.deepEqual(result.query, selection.query);
assert.equal(result.citations.length, 1);
assert.equal(result.citations[0]?.distribution, "restricted");
assert.doesNotMatch(json, /private|evidence|uses/i);
assert.throws(() => capture({ properties: [] }), /SNAPSHOT_PROPERTIES/);
assert.throws(
  () => capture({ properties: ["Rm", "Rm"] }),
  /SNAPSHOT_PROPERTIES/,
);
assert.throws(
  () => capture({ properties: ["Rm", "density"] }),
  /SNAPSHOT_MISSING/,
);
assert.throws(() => capture({ properties: ["E"] }), /SNAPSHOT_UNREFERENCED/);
assert.throws(() => capture({ query: { state: "X" } }), /SNAPSHOT_INCOMPLETE/);
assert.throws(
  () =>
    capture({
      query: { ...selection.query, size: { kind: "thickness", mm: 3.01 } },
    }),
  /SNAPSHOT_MISSING/,
);
assert.throws(
  () => encodeMaterialSnapshot(selection, card, () => undefined),
  /MATERIAL_SOURCE_MISSING/,
);
card.records.push({ ...rm, source: { ...source, revision: 2 } });
assert.throws(() => capture(), /SNAPSHOT_AMBIGUOUS/);
card.records.pop();
const invalid = (patch: object) => () =>
  decodeMaterialSnapshot(JSON.stringify({ ...result, ...patch }));
assert.throws(invalid({ format: "TECHNOLOG-MATERIAL/2" }), /SNAPSHOT_FORMAT/);
assert.throws(invalid({ approved: true }), /SNAPSHOT_FIELDS/);
assert.throws(invalid({ citations: [] }), /SNAPSHOT_CITATION/);
assert.throws(
  invalid({ citations: [...result.citations, ...result.citations] }),
  /SNAPSHOT_CITATION/,
);
assert.throws(
  invalid({ citations: [{ ...result.citations[0], revision: 2 }] }),
  /SNAPSHOT_CITATION/,
);
assert.throws(
  invalid({ query: { ...selection.query, state: "Z" } }),
  /SNAPSHOT_MISSING/,
);
assert.throws(
  () => decodeMaterialSnapshot(json.replace('"MPa"', '"kg"')),
  /MATERIAL_UNIT/,
);
ref.title = "Změna";
selection.query.state = "Z";
source.location = "X";
scope.state = "Z";
card.name = "Změna";
assert.deepEqual(decodeMaterialSnapshot(json), result);
console.log(
  "MATERIAL SNAPSHOT OK · exact bounds, zero, scope, missing, ambiguous, detached JSON, offline validation",
);
