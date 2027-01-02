import { setupMaterialBindings } from "../src/storage/library-setup.mts";
import { restoreTestImage } from "./revision-material-restore.mts";
import { appendRevision } from "../src/storage/revisions.mts";
import assert from "node:assert/strict";
import { backup, DatabaseSync } from "node:sqlite";
import {
  existsSync,
  readFileSync,
  copyFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import {
  backupDatabase,
  restoreProfileDatabase,
} from "../src/storage/database-backup.mts";
import { createProjectStore } from "../src/storage/projects.mts";
import { decodeMaterialSnapshot } from "../src/core/material-snapshot.mts";
import {
  saveTestRevision,
  readTestRevision,
} from "./revision-material-store.mts";

/** Ověří dvě verze materiálu po obnově do nového souboru bez přístupu ke knihovně. */
export async function verifyRevisionMaterial(
  folder: string,
  first: string,
  second: string,
) {
  const src = join(folder, "original.sqlite"),
    legacy = join(folder, "old.techbackup"),
    work = join(folder, "work.sqlite"),
    image = join(folder, "backup.sqlite"),
    target = join(folder, "restored.sqlite");
  const a = readFileSync("fixtures/v32-45.tech"),
    b = readFileSync("fixtures/v32-46.tech");
  const original = new DatabaseSync(src);
  try {
    createProjectStore(original);
    for (const name of ["Páka", "Bez materiálu", "Historie"])
      original.prepare("INSERT INTO projects VALUES(?,?)").run(name, a);
    appendRevision(original, "Historie", 1, b);
    await backupDatabase(original, legacy);
  } finally {
    original.close();
  }
  await restoreProfileDatabase(legacy, work);
  const db = new DatabaseSync(work);
  const check = (reader: DatabaseSync) => {
    assert.deepEqual(readTestRevision(reader, "Historie", 2), {
      archive: b,
      state: "legacy",
      material: null,
    });
    assert.deepEqual(readTestRevision(reader, "Páka", 3), {
      archive: a,
      state: "selected",
      material: decodeMaterialSnapshot(second),
    });
    assert.deepEqual(readTestRevision(reader, "Páka", 2), {
      archive: b,
      state: "selected",
      material: decodeMaterialSnapshot(first),
    });
    assert.deepEqual(readTestRevision(reader, "Páka", 1), {
      archive: a,
      state: "legacy",
      material: null,
    });
    assert.deepEqual(readTestRevision(reader, "Bez materiálu", 2), {
      archive: b,
      state: "none",
      material: null,
    });
    assert.deepEqual(readTestRevision(reader, "Páka", 4), {
      archive: b,
      state: "none",
      material: null,
    });
    assert.throws(
      () => readTestRevision(reader, "Páka", 5),
      /REVISION_MISSING/,
    );
    assert.equal(reader.prepare("PRAGMA foreign_key_check").get(), undefined);
  };
  try {
    db.exec("PRAGMA journal_mode=WAL");
    await setupMaterialBindings(db, join(folder, "before-bindings.techbackup"));
    assert.equal(saveTestRevision(db, "Páka", 1, b, first), 2);
    assert.throws(
      () => saveTestRevision(db, "Páka", 1, a, second),
      /REVISION_CONFLICT/,
    );
    assert.throws(
      () => saveTestRevision(db, "Páka", 2, a, "{}"),
      /SNAPSHOT_FORMAT/,
    );
    assert.throws(() => readTestRevision(db, "Páka", 3), /REVISION_MISSING/);
    assert.equal(saveTestRevision(db, "Páka", 2, a, second), 3);
    saveTestRevision(db, "Bez materiálu", 1, b, null);
    saveTestRevision(db, "Páka", 3, b, null);
    assert.throws(
      () =>
        db
          .prepare("INSERT INTO revision_material VALUES(?,?,'selected',?)")
          .run("Páka", 5, first),
      /FOREIGN KEY/,
    );
    assert.throws(
      () =>
        db.exec("UPDATE revision_material SET snapshot=NULL WHERE revision=3"),
      /CHECK constraint/,
    );
    db.exec(
      "SAVEPOINT missing; DELETE FROM revision_material WHERE revision=3",
    );
    assert.throws(
      () => readTestRevision(db, "Páka", 3),
      /MATERIAL_BINDING_MISSING/,
    );
    db.exec("ROLLBACK TO missing; RELEASE missing");
    check(db);
    await assert.rejects(
      backupDatabase(db, image + ".techbackup"),
      /UNKNOWN_SCHEMA/,
    );
    assert.equal(existsSync(image + ".techbackup"), false);
    await backup(db, image);
    saveTestRevision(db, "Páka", 4, a, first);
  } finally {
    db.close();
  }
  await verifyRejectedImages(folder, image);
  await restoreTestImage(image, target);
  const before = readFileSync(target);
  await assert.rejects(restoreTestImage(image, target), { code: "EEXIST" });
  assert.deepEqual(readFileSync(target), before);
  const restored = new DatabaseSync(target, { readOnly: true });
  try {
    check(restored);
  } finally {
    restored.close();
  }
  console.log(
    "REVISION MATERIAL OK · legacy backup, isolation, rollback, SQLite restore",
  );
}

/** Každé poškození vzniká na nové kopii uzavřeného obrazu. */
async function verifyRejectedImages(folder: string, image: string) {
  const cases: [string, RegExp][] = [
    [
      "DELETE FROM revision_material WHERE revision=3",
      /MATERIAL_BINDING_MISSING/,
    ],
    [
      "DELETE FROM revision_material WHERE state='none'",
      /MATERIAL_BINDING_MISSING/,
    ],
    [
      "DELETE FROM revision_material WHERE state='legacy'",
      /MATERIAL_BINDING_MISSING/,
    ],
    ["PRAGMA user_version=5", /UNKNOWN_SCHEMA/],
    ["CREATE VIEW extra AS SELECT * FROM revisions", /UNKNOWN_SCHEMA/],
    [
      "CREATE TRIGGER extra AFTER DELETE ON revisions BEGIN SELECT 1; END",
      /UNKNOWN_SCHEMA/,
    ],
    ["CREATE INDEX extra ON revision_material(snapshot)", /UNKNOWN_SCHEMA/],
    ["ALTER TABLE revision_material ADD COLUMN extra TEXT", /UNKNOWN_SCHEMA/],
    ["DROP TABLE revision_material", /UNKNOWN_SCHEMA/],
    [
      "UPDATE revision_material SET project='Bez materiálu' WHERE revision=3",
      /DAMAGED_DATABASE/,
    ],
    [
      "DELETE FROM revision_material WHERE project='Páka' AND revision=2; DELETE FROM revisions WHERE project='Páka' AND revision=2",
      /PROJECT_HISTORY/,
    ],
    [
      "UPDATE revision_material SET snapshot='{' WHERE project='Páka' AND revision=2",
      /DAMAGED_MATERIAL_SNAPSHOT/,
    ],
    [
      "UPDATE revision_material SET snapshot=json_set(snapshot,'$.citations',json('[]')) WHERE revision=2",
      /DAMAGED_MATERIAL_SNAPSHOT/,
    ],
    [
      "UPDATE revision_material SET snapshot= snapshot || char(0) || 'x' WHERE revision=3",
      /DAMAGED_MATERIAL_SNAPSHOT/,
    ],
  ];
  const target = join(folder, "rejected.sqlite");
  for (const [index, [sql, error]] of cases.entries()) {
    const path = join(folder, "bad-" + index + ".sqlite");
    copyFileSync(image, path);
    const db = new DatabaseSync(path);
    try {
      db.exec("PRAGMA foreign_keys=OFF; " + sql);
    } finally {
      db.close();
    }
    const before = readFileSync(path);
    await assert.rejects(restoreTestImage(path, target), error);
    assert.equal(existsSync(target), false);
    assert.deepEqual(readFileSync(path), before);
  }
  writeFileSync(target + "-wal", "TEST");
  await assert.rejects(restoreTestImage(image, target), /DATABASE_SIDECAR/);
  assert.equal(existsSync(target), false);
  assert.equal(readFileSync(target + "-wal", "utf8"), "TEST");
  assert.equal(
    readdirSync(folder).some((name) => name.startsWith(".restore-test-")),
    false,
  );
  console.log("REVISION MATERIAL GUARD OK", cases.length);
}
