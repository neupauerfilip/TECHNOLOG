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
      "CREATE TABLE projects(name TEXT PRIMARY KEY, archive BLOB NOT NULL) STRICT; PRAGMA user_version=2",
    );
    createRevisionTable(db);
    const insert = db.prepare("INSERT INTO projects VALUES(?, ?)");
    for (const name of names) insert.run(name, readFileSync(join(root, name)));
    db.exec("COMMIT");
  } else if (mode === "appendB" || mode === "appendC") {
    const base = mode === "appendB" ? 1 : 2;
    const bytes = readFileSync(
      join(root, mode === "appendB" ? "revision-B.tech" : "revision-C.tech"),
    );
    assert.equal(appendRevision(db, "v32-45.tech", base, bytes), base + 1);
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
    assert.equal(db.prepare("PRAGMA user_version").get()?.user_version, 2);
    if (mode === "history") {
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
