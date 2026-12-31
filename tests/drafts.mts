import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { setTimeout as wait } from "node:timers/promises";
import { watchChanges } from "../src/app/autosave.mts";
import {
  createDraftTable,
  readDraft,
  saveDraft,
} from "../src/storage/drafts.mts";
import { createRevisionTable } from "../src/storage/revisions.mts";

const db = new DatabaseSync(":memory:");
try {
  db.exec(
    "CREATE TABLE projects(name TEXT PRIMARY KEY); INSERT INTO projects VALUES('one'),('two')",
  );
  createRevisionTable(db);
  createDraftTable(db);
  const first = {
    project: "one",
    session: "editor",
    base: 1,
    sequence: 1,
    archive: Buffer.from("A"),
  };
  assert.equal(readDraft(db, "one", "editor"), null);
  assert.ok(saveDraft(db, first));
  const target = new EventTarget();
  let writes = 0;
  const stop = watchChanges(
    target,
    () => {
      writes++;
      assert.ok(
        saveDraft(db, { ...first, sequence: 2, archive: Buffer.from("B") }),
      );
    },
    10,
  );
  for (const type of ["input", "change", "pointerup"])
    target.dispatchEvent(new Event(type));
  await wait(35);
  target.dispatchEvent(new Event("input"));
  stop();
  await wait(30);
  assert.equal(writes, 1);
  assert.equal(saveDraft(db, first), false);
  assert.equal(saveDraft(db, { ...first, sequence: 2 }), false);
  assert.equal(saveDraft(db, { ...first, sequence: 3, base: 2 }), false);
  assert.throws(() => saveDraft(db, { ...first, sequence: 0 }), RangeError);
  assert.ok(saveDraft(db, { ...first, session: "other" }));
  assert.ok(saveDraft(db, { ...first, project: "two" }));
  assert.equal(
    Buffer.from(readDraft(db, "one", "editor")!.archive).toString(),
    "B",
  );
  db.exec(
    "UPDATE drafts SET archive=X'43' WHERE project='one' AND session='editor'",
  );
  assert.throws(() => readDraft(db, "one", "editor"), /DAMAGED_DRAFT/);
  assert.equal(readDraft(db, "one", "other")?.sequence, 1);
  assert.equal(readDraft(db, "two", "editor")?.sequence, 1);
  console.log("DRAFT ORDER ISOLATION INTEGRITY OK");
} finally {
  db.close();
}
