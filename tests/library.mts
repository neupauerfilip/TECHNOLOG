import { executeProject } from "../src/storage/project-commands.mts";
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
  type ReferenceResult,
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
  const legacy = readFileSync(path);
  const indexCommand = { kind: "referenceIndex" } as const;
  const builtIn = executeProject(path, indexCommand) as ReferenceResult[];
  assert.equal(builtIn.length, 1);
  assert.ok(builtIn[0]?.terms.includes("measurestep"));
  const input = {
    code: "  TEST  ",
    title: " Vlastní zdroj ",
    area: "04" as const,
    edition: "",
    publisher: "",
    year: "",
    url: "",
  };
  const add = { kind: "addCitation" as const, input };
  assert.throws(() => executeProject(path, add), /LIBRARY_REQUIRED/);
  const baseId = "base:occt-wasm:5.31.0";
  const listCommand = { kind: "references" } as const;
  assert.deepEqual(executeProject(path, listCommand), [
    {
      id: baseId,
      revision: 1,
      code: api.code,
      title: api.title,
      areas: api.areas,
    },
  ]);
  assert.deepEqual(
    executeProject(path, { kind: "reference", id: baseId, revision: 1 }),
    { id: baseId, revision: 1, data: api },
  );
  assert.equal(
    executeProject(path, {
      kind: "reference",
      id: "personal:absent",
      revision: 1,
    }),
    undefined,
  );
  assert.throws(
    () => executeProject(path, { kind: "reference", id: baseId, revision: 0 }),
    /INVALID_REVISION/,
  );
  assert.deepEqual(readFileSync(path), legacy);
  db = new DatabaseSync(path);
  db.exec("CREATE TABLE library_meta(version INTEGER)");
  assert.throws(() => executeProject(path, listCommand), /LIBRARY_SCHEMA/);
  db.exec("DROP TABLE library_meta");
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
  const saved = readFileSync(path);
  assert.deepEqual(
    executeProject(path, { kind: "references", query: "zihani", area: "01" }),
    [
      {
        id,
        revision: 2,
        code: record.code,
        title: "Žíhání",
        areas: record.areas,
      },
    ],
  );
  assert.deepEqual(
    executeProject(path, { kind: "reference", id, revision: 1 }),
    { id, revision: 1, data: record },
  );
  assert.equal(
    executeProject(path, { kind: "reference", id, revision: 3 }),
    undefined,
  );
  assert.deepEqual(readFileSync(path), saved);
  for (const invalid of [
    { code: " " },
    { title: " " },
    { area: "99" },
    { year: "2e3" },
    { url: "javascript:void(0)" },
    { title: "a".repeat(241) },
  ]) {
    assert.throws(
      () =>
        executeProject(path, {
          ...add,
          input: { ...input, ...invalid } as typeof input,
        }),
      /INVALID_REFERENCE/,
    );
  }
  assert.deepEqual(readFileSync(path), saved);
  const forged = {
    ...input,
    status: "approved",
    distribution: "permitted",
    uses: api.uses,
    id: baseId,
  };
  const created = executeProject(path, { ...add, input: forged }) as {
    id: string;
    revision: number;
  };
  assert.match(created.id, /^personal:/);
  assert.equal(created.revision, 1);
  assert.deepEqual(readReference(db, created.id, 1)?.data, {
    code: "TEST",
    title: "Vlastní zdroj",
    areas: ["04"],
    edition: null,
    publisher: null,
    year: null,
    url: null,
    status: "unprocessed",
    availability: "citation",
    distribution: "unknown",
    uses: [],
    evidence: null,
  });
  assert.deepEqual(readReference(db, baseId, 1)?.data, api);
  const edit = { kind: "editCitation" as const, ...created, input };
  assert.deepEqual(executeProject(path, edit), created);
  assert.throws(
    () => executeProject(path, { ...edit, id: baseId }),
    /INVALID_REFERENCE_KEY/,
  );
  assert.throws(
    () => executeProject(path, { ...edit, revision: 0 }),
    /INVALID_REFERENCE_KEY/,
  );
  assert.throws(
    () => executeProject(path, { ...edit, input: { ...input, title: " " } }),
    /INVALID_REFERENCE/,
  );
  assert.equal(readReference(db, created.id, 2), undefined);
  assert.deepEqual(readReference(db, baseId, 1)?.data, api);
  const rich: Reference = {
    ...api,
    availability: "full",
    areas: ["01", "14"],
    status: "approved",
    distribution: "permitted",
    evidence: "TEST",
  };
  const richId = "personal:review";
  saveReference(db, richId, 0, rich);
  const update = { ...edit, id: richId, input: forged };
  assert.deepEqual(executeProject(path, update), { id: richId, revision: 2 });
  assert.deepEqual(readReference(db, richId, 1)?.data, rich);
  assert.deepEqual(readReference(db, richId, 2)?.data, {
    ...rich,
    code: "TEST",
    title: "Vlastní zdroj",
    areas: ["04", "14"],
    edition: null,
    url: null,
    status: "unprocessed",
    distribution: "unknown",
  });
  assert.throws(() => executeProject(path, update), /REFERENCE_CONFLICT/);
  assert.equal(readReference(db, richId, 3), undefined);
  const restricted = { ...rich, distribution: "restricted" as const };
  saveReference(db, "personal:private", 0, restricted);
  executeProject(path, { ...edit, id: "personal:private" });
  assert.equal(
    readReference(db, "personal:private", 2)?.data.distribution,
    "restricted",
  );
  console.log(
    "CITATION REVISION OK · history, conflict, metadata, approval, restricted rights",
  );
  const snapshot = readFileSync(path);
  const index = executeProject(path, indexCommand) as ReferenceResult[];
  assert.deepEqual(
    index.filter((r) => r.id === richId).map((r) => r.revision),
    [2],
  );
  assert.ok(
    index.find((r) => r.id === richId)?.terms.includes("vlastni zdroj"),
  );
  assert.ok(!index.some((r) => "evidence" in r || "url" in r || "uses" in r));
  assert.deepEqual(readFileSync(path), snapshot);
  db.exec("UPDATE library_meta SET version=2");
  assert.throws(() => executeProject(path, indexCommand), /LIBRARY_SCHEMA/);
  console.log(
    "REFERENCE INDEX OK · latest revisions, minimal metadata, read-only",
  );
  assert.throws(() => executeProject(path, edit), /LIBRARY_SCHEMA/);
  assert.throws(() => executeProject(path, add), /LIBRARY_SCHEMA/);
  console.log("PERSONAL CITATION OK · validation, defaults, isolated base");
  assert.throws(() => executeProject(path, listCommand), /LIBRARY_SCHEMA/);
  assert.throws(
    () => executeProject(path, { kind: "reference", id, revision: 1 }),
    /LIBRARY_SCHEMA/,
  );
  assert.ok(Array.isArray(executeProject(path, { kind: "list" })));
  console.log(
    "REFERENCE READER OK · unchanged v4, personal history, unknown version",
  );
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
