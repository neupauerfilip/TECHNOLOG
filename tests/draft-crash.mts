import assert from "node:assert/strict";
import { writeSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { readDraft, saveDraft } from "../src/storage/drafts.mts";

assert.equal(process.env.TECHNOLOG_TEST_DRAFT, "interrupt");
const db = new DatabaseSync("projects.sqlite");
const last = readDraft(db, "v32-45.tech", "editor");
assert.ok(last);
db.exec(
  "PRAGMA journal_mode=DELETE; PRAGMA synchronous=FULL; PRAGMA cache_size=3; PRAGMA cache_spill=ON; BEGIN IMMEDIATE",
);
assert.ok(
  saveDraft(db, {
    ...last,
    sequence: last.sequence + 1,
    archive: Buffer.alloc(512 * 1024, 7),
  }),
);
assert.equal(
  readDraft(db, last.project, last.session)?.sequence,
  last.sequence + 1,
);
assert.ok(db.isTransaction);
writeSync(1, "draft-before-commit");
process.kill(process.pid, "SIGKILL");
