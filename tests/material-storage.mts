import { executeProject } from "../src/storage/project-commands.mts";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createProjectStore } from "../src/storage/projects.mts";
import { initLibrary, saveReference } from "../src/storage/library.mts";
import { personalCitation } from "../src/core/library.mts";
import {
  backupDatabase,
  restoreDatabase,
} from "../src/storage/database-backup.mts";
import {
  initMaterialStore,
  type MaterialSummary,
  readMaterial,
  saveMaterial,
  materialSources,
} from "../src/storage/material.mts";
import type { MaterialCard } from "../src/core/material.mts";

const folder = mkdtempSync(join(tmpdir(), "TECH-karta-"));
const path = join(folder, "test.sqlite");
const db = new DatabaseSync(path);
const id = "personal:card";
const card: MaterialCard = {
  name: "TEST",
  designations: [],
  records: [
    {
      property: "E",
      unit: "MPa",
      scope: {},
      value: { kind: "indicative", amount: 1 },
      source: { id: "personal:test", revision: 1, location: "TEST" },
    },
  ],
};
try {
  createProjectStore(db);
  assert.throws(() => initMaterialStore(db), /LIBRARY_REQUIRED/);
  initLibrary(db);
  assert.equal(readMaterial(db, id, 1), undefined);
  assert.throws(() => saveMaterial(db, id, 0, card), /MATERIAL_STORE_REQUIRED/);
  assert.deepEqual(executeProject(path, { kind: "materialIndex" }), []);
  assert.equal(executeProject(path, { kind: "materialStatus" }), false);
  assert.throws(
    () => executeProject(path, { kind: "addMaterial", card }),
    /MATERIAL_STORE_REQUIRED/,
  );
  initMaterialStore(db);
  assert.throws(() => saveMaterial(db, id, 0, card), /MATERIAL_SOURCE_MISSING/);
  saveReference(
    db,
    "personal:test",
    0,
    personalCitation({
      code: "TEST",
      title: "A",
      area: "01",
      publisher: "",
      year: "",
      edition: "",
      url: "",
    }),
  );
  assert.throws(() => saveMaterial(db, "base:card", 0, card), /MATERIAL_KEY/);
  assert.equal(saveMaterial(db, id, 0, card), 1);
  const other = new DatabaseSync(path);
  try {
    assert.equal(saveMaterial(other, id, 1, { ...card, name: "TEST 2" }), 2);
    assert.throws(() => saveMaterial(db, id, 1, card), /MATERIAL_CONFLICT/);
  } finally {
    other.close();
  }
  assert.deepEqual(readMaterial(db, id, 1), card);
  assert.equal(readMaterial(db, id, 3), undefined);
  const index = executeProject(path, {
    kind: "materialIndex",
  }) as MaterialSummary[];
  assert.equal(index.length, 1);
  assert.match(index[0]!.created, /^\d{4}-/);
  assert.deepEqual(index[0], {
    id,
    revision: 2,
    name: "TEST 2",
    designations: [],
    properties: ["E"],
    created: index[0]!.created,
  });
  const history = () =>
    executeProject(path, { kind: "materialHistory", id }) as MaterialSummary[];
  assert.deepEqual(
    history().map((r) => [r.revision, r.name]),
    [
      [2, "TEST 2"],
      [1, "TEST"],
    ],
  );
  assert.throws(
    () => executeProject(path, { kind: "materialHistory", id: "base:test" }),
    /MATERIAL_KEY/,
  );
  const detail = executeProject(path, {
    kind: "materialDetail",
    id,
    revision: 1,
  });
  assert.deepEqual(detail, {
    card,
    revision: 1,
    sources: [
      {
        status: "found",
        code: "TEST",
        title: "A",
        edition: null,
        year: null,
        verification: "unprocessed",
      },
    ],
  });
  assert.equal(
    executeProject(path, { kind: "materialDetail", id, revision: 3 }),
    undefined,
  );
  assert.equal(executeProject(path, { kind: "materialStatus" }), true);
  const added = executeProject(path, { kind: "addMaterial", card }) as {
    id: string;
    revision: number;
  };
  assert.match(added.id, /^personal:[a-f0-9-]{36}$/);
  assert.equal(added.revision, 1);
  const edit = {
    kind: "editMaterial" as const,
    ...added,
    card: { ...card, name: "TEST EDIT" },
  };
  for (const extra of [
    { approved: true },
    {
      records: [
        {
          ...card.records[0],
          source: { ...card.records[0]!.source, verified: true },
        },
      ],
    },
  ]) {
    assert.throws(
      () =>
        executeProject(path, {
          ...edit,
          card: { ...card, ...extra } as MaterialCard,
        }),
      /MATERIAL_FIELDS/,
    );
  }
  assert.throws(
    () => executeProject(path, { ...edit, revision: 0 }),
    /MATERIAL_KEY/,
  );
  assert.throws(
    () => executeProject(path, { ...edit, id: "base:test" }),
    /MATERIAL_KEY/,
  );
  assert.deepEqual(executeProject(path, edit), { id: added.id, revision: 2 });
  assert.throws(() => executeProject(path, edit), /MATERIAL_CONFLICT/);
  assert.deepEqual(readMaterial(db, added.id, 1), card);
  assert.equal(readMaterial(db, added.id, 2)?.name, "TEST EDIT");
  assert.ok(history().every((row) => row.id === id));
  const out = path + ".techbackup";
  await backupDatabase(db, out);
  await restoreDatabase(out, path + ".copy");
  const restored = new DatabaseSync(path + ".copy", { readOnly: true });
  try {
    assert.deepEqual(readMaterial(restored, id, 1), card);
    assert.equal(readMaterial(restored, id, 2)?.name, "TEST 2");
    assert.equal(
      materialSources(restored, readMaterial(restored, id, 2)!)[0]?.status,
      "found",
    );
  } finally {
    restored.close();
  }
  db.exec("DELETE FROM library_sources");
  await assert.rejects(
    backupDatabase(db, out + ".broken"),
    /MATERIAL_SOURCE_MISSING/,
  );
  assert.ok(!existsSync(out + ".broken"));
  db.exec("DELETE FROM library_materials_v1 WHERE revision=1");
  await assert.rejects(backupDatabase(db, out + ".gap"), /MATERIAL_HISTORY/);
  console.log(
    "MATERIAL STORAGE OK · revisions, conflict, restore, dangling reference, gap",
  );
} finally {
  db.close();
  rmSync(folder, { recursive: true, force: true });
}
