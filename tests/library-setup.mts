import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createProjectStore } from "../src/storage/projects.mts";
import { restoreDatabase } from "../src/storage/database-backup.mts";
import {
  hasLibrary,
  saveReference,
  readReference,
} from "../src/storage/library.mts";
import { stepReference } from "../src/core/library.mts";
import { setupLibrary } from "../src/storage/library-setup.mts";

const folder = mkdtempSync(join(tmpdir(), "TECH založení-"));
const path = join(folder, "projects.sqlite");
const db = new DatabaseSync(path);
const other = new DatabaseSync(path);
try {
  createProjectStore(db);
  db.exec("PRAGMA trusted_schema=OFF");
  const project = readFileSync("fixtures/v32-45.tech");
  db.prepare("INSERT INTO projects VALUES(?,?)").run("Páka", project);
  const before = readFileSync(path);
  const blocked = join(folder, "blocked");
  writeFileSync(blocked, "keep");
  await assert.rejects(setupLibrary(db, blocked));
  assert.equal(readFileSync(blocked, "utf8"), "keep");
  assert.deepEqual(readFileSync(path), before);
  const full = join(folder, "full.techbackup");
  const pages = db.prepare("PRAGMA page_count").get()!.page_count;
  db.exec("PRAGMA max_page_count=" + pages);
  await assert.rejects(setupLibrary(db, full), /disk is full/);
  assert.equal(db.isTransaction, false);
  assert.equal(hasLibrary(db), false);
  assert.deepEqual(readFileSync(path), before);
  assert.deepEqual(
    await restoreDatabase(full, join(folder, "after-error.sqlite")),
    { library: false, projects: 1 },
  );
  db.exec("PRAGMA max_page_count=100000");
  db.exec("PRAGMA journal_mode=WAL");
  db.prepare("INSERT INTO projects VALUES(?,?)").run("Další", project);
  const archive = join(folder, "verified.techbackup");
  const pending = setupLibrary(db, archive);
  assert.throws(() => other.exec("BEGIN IMMEDIATE"), /locked/);
  await pending;
  assert.equal(hasLibrary(other), true);
  assert.equal(db.prepare("PRAGMA user_version").get()?.user_version, 4);
  const restored = join(folder, "restored.sqlite");
  assert.deepEqual(await restoreDatabase(archive, restored), {
    library: false,
    projects: 2,
  });
  const copy = new DatabaseSync(restored, { readOnly: true });
  try {
    assert.deepEqual(
      copy.prepare("SELECT * FROM projects ORDER BY name").all(),
      db.prepare("SELECT * FROM projects ORDER BY name").all(),
    );
  } finally {
    copy.close();
  }
  saveReference(db, "personal:test", 0, stepReference());
  await assert.rejects(setupLibrary(db, blocked), /LIBRARY_EXISTS/);
  assert.deepEqual(
    readReference(db, "personal:test", 1)?.data,
    stepReference(),
  );
  db.exec("UPDATE library_meta SET version=77");
  await assert.rejects(setupLibrary(db, blocked), /LIBRARY_SCHEMA/);
  assert.equal(db.isTransaction, false);
  assert.ok(
    !readdirSync(folder).some((name) => name.startsWith(".technolog-")),
  );
  console.log(
    "LIBRARY SETUP OK · blocked backup, full disk, rollback, WAL, lock, restore, repeat guard",
  );
} finally {
  other.close();
  db.close();
  rmSync(folder, { recursive: true, force: true });
}
