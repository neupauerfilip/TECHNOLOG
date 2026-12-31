import type { DatabaseSync } from "node:sqlite";
import { createRevisionTable } from "./revisions.mts";
import { createConflictTable } from "./conflicts.mts";
import { createDraftTable } from "./drafts.mts";

/** Inicializuje pouze prázdné úložiště projektů. Neprovádí automatické migrace. */
export function createProjectStore(db: DatabaseSync): void {
  db.exec("BEGIN IMMEDIATE");
  try {
    if (
      db.prepare("PRAGMA user_version").get()?.user_version !== 0 ||
      db.prepare("SELECT 1 FROM sqlite_schema LIMIT 1").get()
    )
      throw Error("NOT_EMPTY");
    db.exec(
      "CREATE TABLE projects(name TEXT PRIMARY KEY,archive BLOB NOT NULL CHECK(length(archive)>0)) STRICT; PRAGMA user_version=4",
    );
    createRevisionTable(db);
    createConflictTable(db);
    createDraftTable(db);
    db.exec("COMMIT");
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
}
