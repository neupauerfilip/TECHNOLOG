import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  existsSync,
  rmSync,
  readdirSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createProjectStore } from "../src/storage/projects.mts";
import { saveRevisionOrConflict } from "../src/storage/conflicts.mts";
import { saveDraft } from "../src/storage/drafts.mts";
import { initLibrary, saveReference } from "../src/storage/library.mts";
import { stepReference } from "../src/core/library.mts";
import {
  backupDatabase,
  restoreDatabase,
} from "../src/storage/database-backup.mts";

const dir = mkdtempSync(join(tmpdir(), "TECH obnova-"));
const path = join(dir, "zdroj.sqlite"),
  out = join(dir, "kopie.techbackup"),
  target = join(dir, "nová.sqlite");
const db = new DatabaseSync(path);
const a = readFileSync("fixtures/v32-45.tech"),
  b = readFileSync("fixtures/v32-46.tech");
function snapshot(conn: DatabaseSync) {
  return [
    "projects",
    "drafts",
    "revisions",
    "conflicts",
    "library_sources",
    "library_meta",
  ].map((table) => conn.prepare("SELECT * FROM " + table).all());
}
try {
  createProjectStore(db);
  db.exec("PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0");
  db.prepare("INSERT INTO projects VALUES(?,?)").run("Páka", a);
  await backupDatabase(db, out + ".old");
  assert.deepEqual(await restoreDatabase(out + ".old", target + ".old"), {
    library: false,
    projects: 1,
  });
  initLibrary(db);
  saveRevisionOrConflict(db, "Páka", 1, b);
  saveRevisionOrConflict(db, "Páka", 1, a);
  saveDraft(db, {
    project: "Páka",
    session: "s",
    base: 2,
    sequence: 1,
    archive: a,
  });
  saveReference(db, "personal:test", 0, stepReference());
  saveReference(db, "personal:test", 1, {
    ...stepReference(),
    title: "Zkouška",
  });
  const before = snapshot(db);
  const writer = new DatabaseSync(path);
  try {
    writer.exec(
      "BEGIN IMMEDIATE; INSERT INTO projects VALUES('uncommitted',X'00')",
    );
    await backupDatabase(db, out);
  } finally {
    writer.close();
  }
  assert.deepEqual(snapshot(db), before);
  const original = readFileSync(out);
  await assert.rejects(backupDatabase(db, out), { code: "EEXIST" });
  assert.deepEqual(readFileSync(out), original);
  await assert.rejects(restoreDatabase(out, path), /DATABASE_SIDECAR|EEXIST/);
  saveReference(db, "personal:test", 2, { ...stepReference(), title: "Změna" });
  assert.deepEqual(await restoreDatabase(out, target), {
    library: true,
    projects: 1,
  });
  await assert.rejects(restoreDatabase(out, target), { code: "EEXIST" });
  const restored = new DatabaseSync(target);
  try {
    assert.deepEqual(snapshot(restored), before);
  } finally {
    restored.close();
  }
  const invalid = join(dir, "invalid"),
    failed = join(dir, "failed");
  const damaged = Buffer.from(original);
  damaged[200] = damaged[200]! ^ 1;
  for (const data of [
    damaged,
    original.subarray(0, -12),
    Buffer.from("bad"),
    Buffer.alloc(64),
  ]) {
    writeFileSync(invalid, data);
    await assert.rejects(
      restoreDatabase(invalid, failed),
      /BACKUP_CHECKSUM|BACKUP_FORMAT|TRUNCATED_DATABASE/,
    );
    assert.ok(!existsSync(failed));
  }
  let index = 0;
  for (const [sql, reason] of [
    ["PRAGMA user_version=9", /PROJECT_SCHEMA/],
    ["UPDATE library_meta SET version=2", /LIBRARY_SCHEMA/],
    ["DELETE FROM library_sources WHERE revision=1", /REFERENCE_HISTORY/],
    [
      "UPDATE library_sources SET data='{}' WHERE revision=1",
      /INVALID_REFERENCE/,
    ],
    ["UPDATE drafts SET archive=X'00'", /DAMAGED_DRAFT/],
    ["CREATE TABLE extra(id)", /UNKNOWN_SCHEMA/],
  ] as const) {
    const testPath = target + "-" + index++;
    await restoreDatabase(out, testPath);
    const copy = new DatabaseSync(testPath);
    try {
      copy.exec(sql);
      await assert.rejects(backupDatabase(copy, failed), reason);
    } finally {
      copy.close();
    }
    assert.ok(!existsSync(failed));
    const bytes = readFileSync(testPath);
    writeFileSync(
      invalid,
      Buffer.concat([
        Buffer.from("TECHNOLOG-DATABASE/1\n"),
        bytes,
        createHash("sha256").update(bytes).digest(),
      ]),
    );
    await assert.rejects(restoreDatabase(invalid, failed), reason);
    assert.ok(!existsSync(failed));
  }
  db.exec("INSERT INTO projects VALUES('large',zeroblob(8388608))");
  await backupDatabase(db, out + ".large");
  const abort = new AbortController();
  let interrupted = false;
  const timer = setInterval(() => {
    const tmp = readdirSync(dir).find((s) => s.startsWith(".technolog-"));
    if (!tmp) return;
    const size = statSync(join(dir, tmp, "database.sqlite"), {
      throwIfNoEntry: false,
    })?.size;
    if (size && size < 8388608) {
      interrupted = true;
      abort.abort();
    }
  }, 1);
  try {
    await assert.rejects(
      restoreDatabase(out + ".large", failed, abort.signal),
      { name: "AbortError" },
    );
  } finally {
    clearInterval(timer);
  }
  assert.ok(interrupted && !existsSync(failed));
  assert.ok(!readdirSync(dir).some((s) => s.startsWith(".technolog-")));
  assert.equal(
    db.prepare("PRAGMA integrity_check").get()?.integrity_check,
    "ok",
  );
  assert.deepEqual(readFileSync(out), original);
  console.log(
    "DATABASE BACKUP OK · WAL, revisions, drafts, conflicts, library, integrity, interruption, no overwrite",
  );
} finally {
  db.close();
  rmSync(dir, { recursive: true, force: true });
}
