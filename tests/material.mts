import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {
  matchMaterial,
  validateMaterial,
  type MaterialCard,
  type MaterialRecord,
} from "../src/core/material.mts";
import { personalCitation } from "../src/core/library.mts";
import { materialSources } from "../src/storage/material.mts";
import { createProjectStore } from "../src/storage/projects.mts";
import { initLibrary, saveReference } from "../src/storage/library.mts";

// Syntetické hodnoty pouze pro test hranic, bez vazby na skutečnou značku.
const id = "personal:synthetic";
const row: MaterialRecord = {
  property: "Rm",
  unit: "MPa",
  scope: {
    state: "X",
    temperatureC: 0,
    size: { kind: "thickness", lower: null, upper: { mm: 3, inclusive: true } },
  },
  value: { kind: "guaranteed", min: 1, max: null },
  source: { id, revision: 1, location: "TEST" },
};
const second: MaterialRecord = {
  ...row,
  scope: {
    ...row.scope,
    size: {
      kind: "thickness",
      lower: { mm: 3, inclusive: false },
      upper: null,
    },
  },
  value: { kind: "typical", amount: 2 },
  source: null,
};
const card: MaterialCard = {
  name: "TEST",
  designations: [{ system: "TEST", code: "A" }],
  records: [row, second],
};
const query = {
  state: "X",
  temperatureC: 0,
  size: { kind: "thickness" as const, mm: 3 },
};
const match = () => matchMaterial(card, "Rm", query);
assert.deepEqual(match(), { status: "single", records: [row] });
assert.equal(matchMaterial(card, "Rm", {}).status, "incomplete");
assert.equal(
  matchMaterial(card, "Rm", { ...query, state: "Y" }).status,
  "missing",
);
assert.equal(
  matchMaterial(card, "Rm", { ...query, size: { kind: "diameter", mm: 3 } })
    .status,
  "missing",
);
assert.equal(matchMaterial(card, "E", query).status, "missing");
query.size.mm = 3.001;
assert.deepEqual(match().records, [second]);
query.size.mm = 3;
second.scope.size!.lower!.inclusive = true;
assert.equal(match().status, "choose");
row.scope.size!.upper!.inclusive = false;
second.scope.size!.lower!.inclusive = false;
assert.equal(match().status, "missing");
row.scope.size!.upper!.inclusive = true;
assert.throws(
  () => matchMaterial(card, "Rm", { size: { kind: "width", mm: 0 } }),
  /MATERIAL_SIZE/,
);
for (const patch of [
  { unit: "kg/m³" },
  { property: "unknown" },
  { scope: { orientation: " " } },
  { scope: { size: { ...row.scope.size, lower: { mm: 4, inclusive: true } } } },
  { value: { kind: "guaranteed", min: null, max: null } },
  { value: { kind: "guaranteed", min: 2, max: 1 } },
  { value: { kind: "experimental", amount: NaN } },
  { value: { kind: "experimental", amount: null } },
  { property: "A", unit: "%" },
  { source: { ...row.source, revision: 0 } },
  { property: "density", unit: "kg/m³", value: { kind: "model", amount: 0 } },
]) {
  assert.throws(
    () =>
      validateMaterial({
        ...card,
        records: [{ ...row, ...patch } as MaterialRecord],
      }),
    /MATERIAL_/,
  );
}
validateMaterial({
  ...card,
  records: [
    {
      ...row,
      property: "A",
      unit: "%",
      scope: { gauge: "TEST" },
      value: { kind: "experimental", amount: 0 },
    },
  ],
});
const db = new DatabaseSync(":memory:");
try {
  createProjectStore(db);
  assert.deepEqual(
    materialSources(db, card).map((r) => r.status),
    ["missing", "unreferenced"],
  );
  initLibrary(db);
  const data = personalCitation({
    code: "TEST",
    title: "A",
    area: "01",
    publisher: "",
    year: "",
    edition: "",
    url: "",
  });
  saveReference(db, id, 0, data);
  saveReference(db, id, 1, { ...data, title: "B" });
  db.exec("PRAGMA query_only=ON");
  const historical = materialSources(db, JSON.parse(JSON.stringify(card)))[0]!;
  assert.ok(historical.status === "found");
  assert.equal(historical.entry.data.title, "A");
  assert.equal(historical.entry.revision, 1);
  row.source!.revision = 3;
  assert.equal(materialSources(db, card)[0]?.status, "missing");
} finally {
  db.close();
}
console.log(
  "MATERIAL OK · scope, ranges, units, ambiguity, missing values, exact revision",
);
