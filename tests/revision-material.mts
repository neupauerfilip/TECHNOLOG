import assert from "node:assert/strict";
import { backup, DatabaseSync } from "node:sqlite";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  backupDatabase,
  restoreDatabase,
} from "../src/storage/database-backup.mts";
import { createProjectStore } from "../src/storage/projects.mts";
import { decodeMaterialSnapshot } from "../src/core/material-snapshot.mts";
import {
  createTestBindings,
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
    for (const name of ["Páka", "Bez materiálu"])
      original.prepare("INSERT INTO projects VALUES(?,?)").run(name, a);
    await backupDatabase(original, legacy);
  } finally {
    original.close();
  }
  await restoreDatabase(legacy, work);
  const db = new DatabaseSync(work);
  const check = (reader: DatabaseSync) => {
    assert.deepEqual(readTestRevision(reader, "Páka", 3), {
      archive: a,
      material: decodeMaterialSnapshot(second),
    });
    assert.deepEqual(readTestRevision(reader, "Páka", 2), {
      archive: b,
      material: decodeMaterialSnapshot(first),
    });
    assert.deepEqual(readTestRevision(reader, "Páka", 1), {
      archive: a,
      material: null,
    });
    assert.deepEqual(readTestRevision(reader, "Bez materiálu", 2), {
      archive: b,
      material: null,
    });
    assert.deepEqual(readTestRevision(reader, "Páka", 4), {
      archive: b,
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
    createTestBindings(db);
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
          .prepare("INSERT INTO revision_material VALUES(?,?,?)")
          .run("Páka", 5, first),
      /FOREIGN KEY/,
    );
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
  const copy = new DatabaseSync(image, { readOnly: true });
  try {
    await backup(copy, target);
  } finally {
    copy.close();
  }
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
