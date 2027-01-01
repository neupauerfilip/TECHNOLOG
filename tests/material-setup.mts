import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createProjectStore } from "../src/storage/projects.mts";
import { initLibrary, saveReference } from "../src/storage/library.mts";
import { personalCitation } from "../src/core/library.mts";
import {
  hasMaterialStore,
  saveMaterial,
  readMaterial,
} from "../src/storage/material.mts";
import { setupMaterialStore } from "../src/storage/library-setup.mts";
import { restoreDatabase } from "../src/storage/database-backup.mts";

if (process.argv[2] === "--interrupt") {
  class Interrupted extends DatabaseSync {
    override exec(sql: string) {
      if (sql === "COMMIT" && this.isTransaction && hasMaterialStore(this))
        process.exit(78);
      super.exec(sql);
    }
  }
  await setupMaterialStore(new Interrupted(process.argv[3]!), process.argv[4]!);
  throw Error("COMMIT_NOT_INTERCEPTED");
}
const dir = mkdtempSync(join(tmpdir(), "TECH materiály-"));
const path = join(dir, "profil.sqlite");
const archive = join(dir, "před.techbackup");
const db = new DatabaseSync(path);
const other = new DatabaseSync(path);
const snapshot = (conn: DatabaseSync) => [
  conn.prepare("SELECT * FROM projects ORDER BY name").all(),
  conn.prepare("SELECT * FROM library_sources ORDER BY id,revision").all(),
];
try {
  createProjectStore(db);
  db.exec("PRAGMA trusted_schema=OFF");
  await assert.rejects(setupMaterialStore(db, archive), /LIBRARY_REQUIRED/);
  assert.equal(existsSync(archive), false);
  initLibrary(db);
  const bytes = readFileSync("fixtures/v32-45.tech");
  db.prepare("INSERT INTO projects VALUES(?,?)").run("Páka", bytes);
  const ref = personalCitation({
    code: "TEST",
    title: "A",
    area: "01",
    publisher: "",
    year: "",
    edition: "",
    url: "",
  });
  saveReference(db, "personal:test", 0, ref);
  saveReference(db, "personal:test", 1, { ...ref, title: "B" });
  const before = readFileSync(path);
  const blocked = archive + ".occupied";
  writeFileSync(blocked, "keep");
  await assert.rejects(setupMaterialStore(db, blocked), { code: "EEXIST" });
  assert.equal(readFileSync(blocked, "utf8"), "keep");
  db.exec(
    "PRAGMA max_page_count=" +
      db.prepare("PRAGMA page_count").get()!.page_count,
  );
  await assert.rejects(
    setupMaterialStore(db, archive + ".full"),
    /disk is full/,
  );
  assert.equal(db.isTransaction, false);
  assert.equal(hasMaterialStore(db), false);
  assert.deepEqual(readFileSync(path), before);
  db.exec("PRAGMA max_page_count=100000; PRAGMA journal_mode=WAL");
  db.prepare("INSERT INTO projects VALUES(?,?)").run("Další", bytes);
  const original = snapshot(db);
  const changed = setupMaterialStore(db, archive + ".changed");
  db.exec("DELETE FROM projects");
  await assert.rejects(changed, /PROFILE_CHANGED/);
  assert.deepEqual(snapshot(db), original);
  const child = spawnSync(
    process.execPath,
    [fileURLToPath(import.meta.url), "--interrupt", path, archive + ".crash"],
    { encoding: "utf8", timeout: 30000 },
  );
  assert.equal(child.status, 78, child.stderr);
  assert.equal(hasMaterialStore(other), false);
  assert.deepEqual(snapshot(other), original);
  const pending = setupMaterialStore(db, archive);
  assert.throws(() => other.exec("BEGIN IMMEDIATE"), /locked/);
  await pending;
  assert.equal(hasMaterialStore(other), true);
  assert.deepEqual(snapshot(other), original);
  saveMaterial(db, "personal:card", 0, {
    name: "TEST",
    designations: [],
    records: [],
  });
  await assert.rejects(
    setupMaterialStore(db, archive + ".again"),
    /MATERIAL_STORE_EXISTS/,
  );
  assert.equal(existsSync(archive + ".again"), false);
  assert.equal(readMaterial(other, "personal:card", 1)?.name, "TEST");
  for (const suffix of [".full", ".crash", ""]) {
    const target = archive + suffix + ".sqlite";
    await restoreDatabase(archive + suffix, target);
    const restored = new DatabaseSync(target, { readOnly: true });
    try {
      assert.equal(hasMaterialStore(restored), false);
      const [projects, sources] = snapshot(restored);
      assert.deepEqual(sources, original[1]);
      if (suffix === ".full") assert.equal(projects?.length, 1);
      else assert.deepEqual(projects, original[0]);
    } finally {
      restored.close();
    }
  }
  assert.equal(db.prepare("PRAGMA user_version").get()?.user_version, 4);
  assert.ok(!readdirSync(dir).some((name) => name.startsWith(".technolog-")));
  console.log(
    "MATERIAL SETUP OK · blocked, full, concurrent change, process exit before commit, WAL, rollback, restore",
  );
} finally {
  other.close();
  db.close();
  rmSync(dir, { recursive: true, force: true });
}
