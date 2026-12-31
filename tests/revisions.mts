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
    "CREATE TABLE projects(name TEXT PRIMARY KEY) STRICT; INSERT INTO projects VALUES('one'),('two')",
  );
  createRevisionTable(first);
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
} finally {
  second.close();
  first.close();
  rmSync(folder, { recursive: true, force: true });
}
