import assert from "node:assert/strict";
import { writeSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

// Spouští pouze sqlite.mts v dočasné pracovní složce se zkušební kopií.
assert.equal(process.env.TECHNOLOG_SQLITE_TEST, "interrupt");
const db = new DatabaseSync("writer.sqlite");
assert.equal(
  db.prepare("PRAGMA journal_mode=DELETE").get()?.journal_mode,
  "delete",
);
// Malá cache vynutí zápis nepotvrzených stránek do souboru před pádem.
db.exec(`
  PRAGMA synchronous=FULL;
  PRAGMA cache_size=3;
  PRAGMA cache_spill=ON;
  BEGIN IMMEDIATE;
  PRAGMA user_version=2;
  UPDATE projects SET archive=zeroblob(262144);
`);
assert.equal(
  db
    .prepare("SELECT count(*) AS n FROM projects WHERE length(archive)=262144")
    .get()?.n,
  2,
);
assert.ok(db.isTransaction);
writeSync(1, "before-commit");
process.kill(process.pid, "SIGKILL");
