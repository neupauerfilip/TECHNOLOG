import type { DatabaseSync } from "node:sqlite";
import { appendRevision } from "../src/storage/revisions.mts";
import { decodeMaterialSnapshot } from "../src/core/material-snapshot.mts";

/** Pouze pro dočasnou kopii. Originál projektu má číslo 1 a nemá řádek v revisions. */
export function createTestBindings(db: DatabaseSync) {
  db.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE revision_material(
      project TEXT NOT NULL, revision INTEGER NOT NULL,
      snapshot TEXT NOT NULL,
      PRIMARY KEY(project,revision),
      FOREIGN KEY(project,revision) REFERENCES revisions(project,revision)
    ) STRICT`);
}

/** Přidá archiv i volitelný materiál v jedné transakci. Při konfliktu nic nepřepíše. */
export function saveTestRevision(
  db: DatabaseSync,
  project: string,
  base: number,
  archive: Uint8Array,
  snapshot: string | null,
) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const revision = appendRevision(db, project, base, archive);
    if (revision === null) throw Error("REVISION_CONFLICT");
    if (snapshot !== null) {
      decodeMaterialSnapshot(snapshot);
      db.prepare("INSERT INTO revision_material VALUES(?,?,?)").run(
        project,
        revision,
        snapshot,
      );
    }
    db.exec("COMMIT");
    return revision;
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
}

/** Čte archiv a jeho vlastní kopii společně. Chybějící revize není projekt bez materiálu. */
export function readTestRevision(
  db: DatabaseSync,
  project: string,
  revision: number,
) {
  const row = db
    .prepare(
      `SELECT a.archive,m.snapshot FROM (
    SELECT name AS project,1 AS revision,archive FROM projects
    UNION ALL SELECT project,revision,archive FROM revisions
  ) a LEFT JOIN revision_material m USING(project,revision)
  WHERE a.project=? AND a.revision=?`,
    )
    .get(project, revision);
  if (!row) throw Error("REVISION_MISSING");
  return {
    archive: Buffer.from(row.archive as Uint8Array),
    material:
      row.snapshot === null
        ? null
        : decodeMaterialSnapshot(String(row.snapshot)),
  };
}
