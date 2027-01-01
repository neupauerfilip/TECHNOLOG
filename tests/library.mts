import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  areas,
  stepReference,
  validateReference,
  type Reference,
} from "../src/core/library.mts";
import { cs, en } from "../src/i18n/library.mts";
import { createProjectStore } from "../src/storage/projects.mts";
import {
  initLibrary,
  saveReference,
  readReference,
  findReferences,
} from "../src/storage/library.mts";

assert.equal(areas.length, 16);
for (const labels of [cs, en])
  assert.deepEqual(Object.keys(labels).sort(), areas);
const api = stepReference();
validateReference(api);
const pkg = JSON.parse(
  readFileSync("node_modules/occt-wasm/package.json", "utf8"),
);
assert.equal(api.edition, pkg.version);
assert.equal(api.title, pkg.description);
const kernel = readFileSync("src/geometry/step.mts", "utf8");
for (const use of api.uses)
  assert.ok(kernel.includes("kernel." + use.location.split(".")[1] + "("));
const dir = mkdtempSync(join(tmpdir(), "technolog-library-"));
const path = join(dir, "test.db");
let db = new DatabaseSync(join(dir, "original.db"));
try {
  assert.throws(() => initLibrary(db), /PROJECT_SCHEMA/);
  createProjectStore(db);
  db.prepare("INSERT INTO projects VALUES(?,?)").run(
    "test",
    Buffer.from("data"),
  );
  db.prepare("VACUUM INTO ?").run(path);
  db.close();
  db = new DatabaseSync(path);
  initLibrary(db);
  initLibrary(db);
  const source = findReferences(db, "measureStep", "14")[0]!;
  assert.deepEqual(source.data, api);
  assert.throws(
    () => saveReference(db, source.id, 0, api),
    /INVALID_REFERENCE_KEY/,
  );
  source.data.title = "modified";
  assert.deepEqual(readReference(db, source.id, 1)?.data, api);
  const id = "personal:example";
  const record: Reference = {
    ...api,
    code: "TEST",
    title: "Příliš žluťoučký ' test",
    areas: ["01", "14"],
    status: "unprocessed",
    availability: "missing",
    edition: null,
    url: null,
    uses: [],
  };
  for (const invalid of [
    { code: " " },
    { areas: ["17"] },
    { areas: ["01", "01"] },
    { distribution: "permitted" },
    { status: "approved" },
    { url: "javascript:void(0)" },
    { uses: [{}] },
  ]) {
    assert.throws(
      () => saveReference(db, id, 0, { ...record, ...invalid } as Reference),
      /INVALID_REFERENCE/,
    );
  }
  assert.equal(saveReference(db, id, 0, record), 1);
  const other = new DatabaseSync(path);
  try {
    assert.equal(
      saveReference(db, id, 1, {
        ...record,
        title: "Žíhání",
        status: "verified",
        availability: "full",
        edition: "test",
        distribution: "restricted",
      }),
      2,
    );
    assert.throws(
      () => saveReference(other, id, 1, record),
      /REFERENCE_CONFLICT/,
    );
  } finally {
    other.close();
  }
  db.close();
  db = new DatabaseSync(path);
  initLibrary(db);
  assert.equal(findReferences(db, "prilis").length, 0);
  assert.equal(findReferences(db, "' OR 1=1").length, 0);
  for (const area of ["01", "14"] as const)
    assert.equal(findReferences(db, "zihani", area)[0]?.revision, 2);
  assert.equal(findReferences(db, "", "16").length, 0);
  assert.deepEqual(readReference(db, id, 1)?.data, record);
  assert.equal(readReference(db, id, 3), undefined);
  assert.equal(
    db.prepare("SELECT CAST(archive AS TEXT) AS a FROM projects").get()?.a,
    "data",
  );
  assert.equal(db.prepare("PRAGMA user_version").get()?.user_version, 4);
  db.exec("UPDATE library_meta SET version=2");
  assert.throws(() => initLibrary(db), /LIBRARY_SCHEMA/);
  assert.throws(() => findReferences(db), /LIBRARY_SCHEMA/);
  assert.throws(() => readReference(db, id, 1), /LIBRARY_SCHEMA/);
  assert.throws(() => saveReference(db, id, 2, record), /LIBRARY_SCHEMA/);
  assert.equal(db.isTransaction, false);
  assert.equal(
    db.prepare("PRAGMA integrity_check").get()?.integrity_check,
    "ok",
  );
  console.log(
    "LIBRARY OK · 16 areas, STEP API, revisions, conflict, rights, reopen, project integrity",
  );
} finally {
  if (db.isOpen) db.close();
  rmSync(dir, { recursive: true, force: true });
}
