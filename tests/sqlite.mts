import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync, backup } from "node:sqlite";

const root = mkdtempSync(join(tmpdir(), "technolog-e3-"));
const original = join(root, "original.sqlite");
const snapshot = join(root, "before.sqlite");
const recovered = join(root, "recovered.sqlite");
const projects = ["v32-45.tech", "v32-46.tech"].map((name) => ({
  name,
  bytes: readFileSync(join("fixtures", name)),
}));

/** Porovná každý archiv s původním souborem, včetně obsahu příloh. */
function verify(db: DatabaseSync, version: 1 | 2) {
  assert.equal(
    db.prepare("PRAGMA integrity_check").get()?.integrity_check,
    "ok",
  );
  assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
  assert.equal(db.prepare("PRAGMA user_version").get()?.user_version, version);
  const rows = db.prepare("SELECT * FROM projects ORDER BY name").all();
  assert.equal(rows.length, projects.length);
  for (const [index, project] of projects.entries()) {
    const row = rows[index];
    assert.ok(row && row.archive instanceof Uint8Array);
    assert.equal(row.name, project.name);
    assert.deepEqual(Buffer.from(row.archive), project.bytes);
    if (version === 2) assert.equal(row.digest, digest(project.bytes));
    else assert.ok(!("digest" in row));
  }
}

/** Otisk uloženého balíčku slouží ke kontrole integrity při migraci. */
function digest(data: Uint8Array) {
  return createHash("sha256").update(data).digest("hex");
}

/** Zkušební migrace přidá kontrolní součet. Chyba musí vrátit i změnu schématu. */
function migrate(db: DatabaseSync, interrupt = false) {
  db.exec("BEGIN IMMEDIATE");
  try {
    verify(db, 1);
    db.exec(`CREATE TABLE next_projects (
      name TEXT PRIMARY KEY, archive BLOB NOT NULL,
      digest TEXT NOT NULL CHECK(length(digest)=64)
    ) STRICT`);
    const insert = db.prepare("INSERT INTO next_projects VALUES(?,?,?)");
    for (const row of db.prepare("SELECT name, archive FROM projects").all()) {
      assert.ok(
        row.archive instanceof Uint8Array && typeof row.name === "string",
      );
      insert.run(row.name, row.archive, digest(row.archive));
    }
    db.exec(
      "DROP TABLE projects; ALTER TABLE next_projects RENAME TO projects; PRAGMA user_version=2",
    );
    if (interrupt) throw new Error("test-interruption");
    verify(db, 2);
    db.exec("COMMIT");
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
}

/** Otevře existující kopii bez možnosti vytvořit prázdnou databázi. */
function checkFile(path: string, version: 1 | 2) {
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    verify(db, version);
  } finally {
    db.close();
  }
}

try {
  const seed = new DatabaseSync(original);
  try {
    seed.exec(
      "CREATE TABLE projects(name TEXT PRIMARY KEY, archive BLOB NOT NULL) STRICT; PRAGMA user_version=1",
    );
    const insert = seed.prepare("INSERT INTO projects VALUES(?,?)");
    for (const { name, bytes } of projects) insert.run(name, bytes);
  } finally {
    seed.close();
  }
  checkFile(original, 1);
  const db = new DatabaseSync(original);
  try {
    await backup(db, snapshot);
    checkFile(snapshot, 1);
    assert.throws(() => migrate(db, true), /test-interruption/);
  } finally {
    db.close();
  }
  checkFile(original, 1);
  // Ztráta pracovní kopie po návratu transakce. Záloha zůstává jen pro čtení.
  writeFileSync(original, "damaged");
  assert.throws(() => checkFile(original, 1), { errcode: 26 });
  const source = new DatabaseSync(snapshot, { readOnly: true });
  try {
    verify(source, 1);
    await backup(source, recovered);
  } finally {
    source.close();
  }
  checkFile(recovered, 1);
  const restored = new DatabaseSync(recovered);
  try {
    migrate(restored);
    assert.throws(() => migrate(restored), assert.AssertionError);
    verify(restored, 2);
  } finally {
    restored.close();
  }
  checkFile(recovered, 2);
  checkFile(snapshot, 1);
  for (const { name, bytes } of projects)
    assert.deepEqual(readFileSync(join("fixtures", name)), bytes);
  console.log(
    "SQLITE OK: reopen, rollback, corruption, restore, migration, repeat guard",
  );
} finally {
  rmSync(root, { recursive: true, force: true });
}
