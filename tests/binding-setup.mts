import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  existsSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createProjectStore } from "../src/storage/projects.mts";
import { initLibrary } from "../src/storage/library.mts";
import { initMaterialStore, saveMaterial } from "../src/storage/material.mts";
import { saveDraft } from "../src/storage/drafts.mts";
import { saveRevisionOrConflict } from "../src/storage/conflicts.mts";
import { setupMaterialBindings } from "../src/storage/library-setup.mts";
import { installMaterialBindings } from "../src/storage/material-bindings.mts";
import {
  restoreDatabase,
  backupMaterialDatabase,
  restoreProfileDatabase,
} from "../src/storage/database-backup.mts";

/** Při zkoušce pádu ukončí jen podřízený proces až po vytvoření všech vazeb. */
class Interrupted extends DatabaseSync {
  override exec(sql: string) {
    if (sql === "COMMIT" && this.isTransaction && tables(this).length === 4)
      process.exit(79);
    super.exec(sql);
  }
}
/** Najde i částečně založenou evidenci. */
function tables(db: DatabaseSync) {
  return db
    .prepare(
      "SELECT name FROM sqlite_schema WHERE type='table' AND name GLOB '*_material'",
    )
    .all()
    .map((row) => String(row.name));
}
/** Zahrnuje staré archivy, pořadí konceptu, konflikty i knihovnu včetně historie. */
function original(db: DatabaseSync) {
  return [
    "projects",
    "revisions",
    "drafts",
    "conflicts",
    "library_sources",
    "library_meta",
    "library_materials_v1",
  ].map((table) => db.prepare("SELECT * FROM " + table).all());
}
if (process.argv[2] === "--interrupt") {
  await setupMaterialBindings(
    new Interrupted(process.argv[3]!),
    process.argv[4]!,
  );
  throw Error("COMMIT_NOT_INTERCEPTED");
}
const dir = mkdtempSync(join(tmpdir(), "TECH vazby-"));
const path = join(dir, "profil.sqlite"),
  archive = join(dir, "před.techbackup");
const db = new DatabaseSync(path),
  other = new DatabaseSync(path);
try {
  createProjectStore(db);
  assert.throws(() => installMaterialBindings(db), /TRANSACTION_REQUIRED/);
  initLibrary(db);
  await assert.rejects(
    setupMaterialBindings(db, archive),
    /INCOMPLETE_LIBRARY/,
  );
  assert.equal(existsSync(archive), false);
  initMaterialStore(db);
  saveMaterial(db, "personal:test", 0, {
    name: "TEST",
    designations: [],
    records: [],
  });
  saveMaterial(db, "personal:test", 1, {
    name: "TEST B",
    designations: [],
    records: [],
  });
  const a = readFileSync("fixtures/v32-45.tech"),
    b = readFileSync("fixtures/v32-46.tech");
  db.prepare("INSERT INTO projects VALUES(?,?)").run("Páka", a);
  saveRevisionOrConflict(db, "Páka", 1, b);
  saveRevisionOrConflict(db, "Páka", 1, a);
  saveDraft(db, {
    project: "Páka",
    session: "A",
    base: 2,
    sequence: 7,
    archive: b,
  });
  const before = original(db);
  /** Po neúspěchu musí být původní data plně čitelná a transakce ukončena. */
  function unchanged() {
    assert.equal(db.isTransaction, false);
    assert.deepEqual(tables(other), []);
    assert.deepEqual(original(other), before);
    assert.equal(other.prepare("PRAGMA user_version").get()?.user_version, 4);
  }
  writeFileSync(archive + ".occupied", "keep");
  await assert.rejects(setupMaterialBindings(db, archive + ".occupied"), {
    code: "EEXIST",
  });
  assert.equal(readFileSync(archive + ".occupied", "utf8"), "keep");
  unchanged();
  db.exec(
    "PRAGMA max_page_count=" +
      db.prepare("PRAGMA page_count").get()!.page_count,
  );
  await assert.rejects(
    setupMaterialBindings(db, archive + ".full"),
    /disk is full/,
  );
  unchanged();
  db.exec("PRAGMA max_page_count=100000; PRAGMA journal_mode=WAL");
  const abort = new AbortController();
  const pending = setupMaterialBindings(db, archive + ".abort", abort.signal);
  abort.abort();
  await assert.rejects(pending, { name: "AbortError" });
  unchanged();
  for (const [suffix, sql] of [
    [".changed", "DELETE FROM drafts"],
    [".version", "PRAGMA user_version=9"],
  ] as const) {
    const setup = setupMaterialBindings(db, archive + suffix);
    db.exec(sql);
    await assert.rejects(setup, /PROFILE_CHANGED/);
    unchanged();
  }
  const child = spawnSync(
    process.execPath,
    [fileURLToPath(import.meta.url), "--interrupt", path, archive + ".crash"],
    { timeout: 30000, encoding: "utf8" },
  );
  assert.equal(child.status, 79, child.stderr);
  unchanged();
  const activate = setupMaterialBindings(db, archive);
  assert.throws(() => other.exec("BEGIN IMMEDIATE"), /locked/);
  await activate;
  assert.deepEqual(original(other), before);
  assert.equal(tables(other).length, 4);
  for (const table of tables(other)) {
    const rows = other.prepare("SELECT state,snapshot FROM " + table).all();
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.state, "legacy");
    assert.equal(rows[0]?.snapshot, null);
  }
  assert.equal(
    other.prepare("SELECT sequence FROM draft_material").get()?.sequence,
    7,
  );
  await assert.rejects(
    setupMaterialBindings(db, archive + ".repeat"),
    /BINDINGS_EXIST/,
  );
  assert.equal(existsSync(archive + ".repeat"), false);
  for (const suffix of [".full", ".changed", ".version", ".crash", ""]) {
    const target = archive + suffix + ".sqlite";
    await restoreDatabase(archive + suffix, target);
    const restored = new DatabaseSync(target, { readOnly: true });
    try {
      assert.deepEqual(original(restored), before);
      assert.deepEqual(tables(restored), []);
    } finally {
      restored.close();
    }
  }
  await backupMaterialDatabase(db, archive + ".v2");
  const next = join(dir, "nový.sqlite");
  await restoreProfileDatabase(archive + ".v2", next);
  const copy = new DatabaseSync(next, { readOnly: true });
  try {
    assert.deepEqual(original(copy), before);
    assert.equal(tables(copy).length, 4);
  } finally {
    copy.close();
  }
  assert.ok(!readdirSync(dir).some((name) => name.startsWith(".technolog-")));
  console.log(
    "BINDING SETUP OK · full, abort, data and version change, crash, lock, legacy, v1 rollback, v2 restore",
  );
} finally {
  other.close();
  db.close();
  rmSync(dir, { recursive: true, force: true });
}
