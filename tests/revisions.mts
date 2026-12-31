import {
  createConflictTable,
  pendingConflicts,
  saveConflictAs,
  saveRevisionOrConflict,
} from "../src/storage/conflicts.mts";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  appendRevision,
  createRevisionTable,
} from "../src/storage/revisions.mts";

const folder = mkdtempSync(join(tmpdir(), "tech-revisions-"));
const path = join(folder, "test.sqlite");
const first = new DatabaseSync(path);
const second = new DatabaseSync(path);
try {
  first.exec(
    "CREATE TABLE projects(name TEXT PRIMARY KEY,archive BLOB NOT NULL) STRICT; INSERT INTO projects VALUES('one',X'41'),('two',X'42')",
  );
  createRevisionTable(first);
  createConflictTable(first);
  const bytes = Buffer.from("B");
  for (const base of [0, -1, 1.5, NaN, Number.MAX_SAFE_INTEGER])
    assert.throws(() => appendRevision(first, "one", base, bytes), RangeError);
  assert.throws(
    () => appendRevision(first, "one", 1, Buffer.alloc(0)),
    RangeError,
  );
  assert.throws(() => appendRevision(first, "unknown", 1, bytes), {
    errcode: 787,
  });
  assert.equal(appendRevision(first, "one", 1, bytes), 2);
  const base = second
    .prepare("SELECT MAX(revision) AS n FROM revisions WHERE project=?")
    .get("one")?.n;
  assert.ok(typeof base === "number" && base === 2);
  assert.equal(appendRevision(first, "one", base, Buffer.from("C")), 3);
  assert.equal(appendRevision(second, "one", base, Buffer.from("stale")), null);
  assert.equal(appendRevision(second, "one", 4, bytes), null);
  assert.equal(appendRevision(second, "two", 1, bytes), 2);
  const history = first
    .prepare(
      "SELECT project, revision, CAST(archive AS TEXT) AS payload FROM revisions ORDER BY project,revision",
    )
    .all();
  assert.deepEqual(
    history.map((r) => [r.project, r.revision, r.payload]),
    [
      ["one", 2, "B"],
      ["one", 3, "C"],
      ["two", 2, "B"],
    ],
  );
  console.log("SQLITE TWO CONNECTIONS OK");
  assert.throws(
    () => saveRevisionOrConflict(second, "one", 9, bytes),
    /UNKNOWN_BASE/,
  );
  const a = saveRevisionOrConflict(second, "one", 2, Buffer.from("draft 1"));
  const b = saveRevisionOrConflict(second, "one", 2, Buffer.from("draft 2"));
  assert.ok(a.kind === "conflict" && b.kind === "conflict" && a.id !== b.id);
  assert.throws(() => saveConflictAs(first, a.id, "two"), { errcode: 1555 });
  assert.throws(() => saveConflictAs(first, a.id, "  "), /EMPTY_PROJECT_NAME/);
  first.exec(
    "CREATE TRIGGER stop_delete BEFORE DELETE ON conflicts BEGIN SELECT RAISE(ABORT,'interrupted'); END",
  );
  assert.throws(() => saveConflictAs(first, a.id, "copy"), /interrupted/);
  first.exec("DROP TRIGGER stop_delete");
  assert.equal(
    first.prepare("SELECT 1 FROM projects WHERE name='copy'").get(),
    undefined,
  );
  assert.deepEqual(pendingConflicts(first, "one"), [
    { id: a.id, base: 2 },
    { id: b.id, base: 2 },
  ]);
  assert.deepEqual(pendingConflicts(first, "two"), []);
  saveConflictAs(first, a.id, "copy");
  assert.throws(
    () => saveConflictAs(second, a.id, "repeat"),
    /UNKNOWN_CONFLICT/,
  );
  assert.deepEqual(pendingConflicts(second, "one"), [{ id: b.id, base: 2 }]);
  assert.equal(
    second
      .prepare(
        "SELECT CAST(archive AS TEXT) AS data FROM projects WHERE name='copy'",
      )
      .get()?.data,
    "draft 1",
  );
  assert.deepEqual(saveRevisionOrConflict(second, "copy", 1, bytes), {
    kind: "revision",
    revision: 2,
  });
  assert.equal(
    first
      .prepare("SELECT max(revision) AS n FROM revisions WHERE project='one'")
      .get()?.n,
    3,
  );
  console.log("SQLITE CONFLICT ROLLBACK OK");
} finally {
  second.close();
  first.close();
  rmSync(folder, { recursive: true, force: true });
}
