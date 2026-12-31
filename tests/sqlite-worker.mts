import {
  createDraftTable,
  readDraft,
  saveDraft,
} from "../src/storage/drafts.mts";
import {
  createConflictTable,
  pendingConflicts,
  saveConflictAs,
  saveRevisionOrConflict,
} from "../src/storage/conflicts.mts";
import {
  appendRevision,
  createRevisionTable,
} from "../src/storage/revisions.mts";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

const root = process.env.TECHNOLOG_TEST_DIR;
const mode = process.env.TECHNOLOG_TEST_MODE;
assert.ok(
  root &&
    (mode === "write" ||
      mode === "read" ||
      mode === "autosave" ||
      mode === "conflict" ||
      mode === "recover" ||
      mode === "appendB" ||
      mode === "appendC" ||
      mode === "history"),
);
const names = ["v32-45.tech", "v32-46.tech"];
const db = new DatabaseSync(join(root, "projects.sqlite"), {
  readOnly: mode === "read" || mode === "history",
  enableForeignKeyConstraints: true,
});
try {
  if (mode === "write") {
    db.exec("BEGIN IMMEDIATE");
    db.exec(
      "CREATE TABLE projects(name TEXT PRIMARY KEY, archive BLOB NOT NULL) STRICT; PRAGMA user_version=4",
    );
    createRevisionTable(db);
    createConflictTable(db);
    createDraftTable(db);
    const insert = db.prepare("INSERT INTO projects VALUES(?, ?)");
    for (const name of names) insert.run(name, readFileSync(join(root, name)));
    db.exec("COMMIT");
  } else if (mode === "autosave") {
    assert.ok(
      saveDraft(db, {
        project: "v32-45.tech",
        session: "editor",
        base: 3,
        sequence: 1,
        archive: readFileSync(join(root, "draft.tech")),
      }),
    );
  } else if (mode === "conflict") {
    const draft = readFileSync(join(root, "revision-X.tech"));
    const result = saveRevisionOrConflict(db, "v32-45.tech", 2, draft);
    assert.equal(result.kind, "conflict");
  } else if (mode === "recover") {
    const pending = pendingConflicts(db, "v32-45.tech");
    assert.equal(pending.length, 1);
    const copy = pending[0];
    assert.ok(copy && copy.base === 2);
    assert.throws(() => saveConflictAs(db, copy.id, "v32-46.tech"), {
      errcode: 1555,
    });
    assert.deepEqual(pendingConflicts(db, "v32-45.tech"), pending);
    saveConflictAs(db, copy.id, "revision-X.tech");
    console.log("SQLITE CONFLICT SAVED AS COPY");
  } else if (mode === "appendB" || mode === "appendC") {
    const base = mode === "appendB" ? 1 : 2;
    const bytes = readFileSync(
      join(root, mode === "appendB" ? "revision-B.tech" : "revision-C.tech"),
    );
    assert.deepEqual(saveRevisionOrConflict(db, "v32-45.tech", base, bytes), {
      kind: "revision",
      revision: base + 1,
    });
    if (mode === "appendC") {
      const stale = readFileSync(join(root, "revision-B.tech"));
      assert.equal(appendRevision(db, "v32-45.tech", 2, stale), null);
      console.log("SQLITE STALE WRITE REJECTED");
    }
    const append = db.prepare("INSERT INTO revisions VALUES(?,?,?)");
    // Opakovaný zápis téhož čísla nesmí nahradit uloženou revizi.
    assert.throws(
      () => append.run("v32-45.tech", 2, Buffer.from("duplicate")),
      { errcode: 1555 },
    );
    assert.throws(() => append.run("unknown.tech", 2, bytes), { errcode: 787 });
  } else {
    assert.equal(
      db.prepare("PRAGMA integrity_check").get()?.integrity_check,
      "ok",
    );
    assert.equal(db.prepare("PRAGMA user_version").get()?.user_version, 4);
    if (mode === "history") {
      const draft = readDraft(db, "v32-45.tech", "editor");
      assert.ok(draft && draft.sequence === 1 && draft.base === 3);
      writeFileSync(join(root, "restored-draft.tech"), draft.archive, {
        flag: "wx",
      });
      names.push("revision-X.tech");
      assert.deepEqual(pendingConflicts(db, "v32-45.tech"), []);
      assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
      const rows = db
        .prepare(
          "SELECT project, revision, archive FROM revisions ORDER BY revision",
        )
        .all();
      assert.equal(rows.length, 2);
      for (const [index, row] of rows.entries()) {
        assert.ok(row.archive instanceof Uint8Array);
        assert.equal(row.project, "v32-45.tech");
        assert.equal(row.revision, index + 2);
        writeFileSync(
          join(
            root,
            index === 0
              ? "restored-revision-B.tech"
              : "restored-revision-C.tech",
          ),
          row.archive,
          { flag: "wx" },
        );
      }
    }
    assert.equal(
      db.prepare("SELECT count(*) AS n FROM projects").get()?.n,
      names.length,
    );
    const select = db.prepare("SELECT archive FROM projects WHERE name=?");
    for (const name of names) {
      const row = select.get(name);
      assert.ok(row?.archive instanceof Uint8Array);
      writeFileSync(join(root, "restored-" + name), row.archive, {
        flag: "wx",
      });
    }
  }
  const version = db
    .prepare("SELECT sqlite_version() AS version")
    .get()?.version;
  console.log(
    "SQLITE WORKER",
    mode,
    process.pid,
    version,
    process.versions.electron,
  );
} finally {
  db.close();
}
process.exit(0);
