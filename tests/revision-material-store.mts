import { createWorkingBindings } from "./working-material.mts";
import type { DatabaseSync } from "node:sqlite";
import { appendRevision } from "../src/storage/revisions.mts";
import { decodeMaterialSnapshot } from "../src/core/material-snapshot.mts";

/** Pouze pro dočasnou kopii. Originál projektu má číslo 1 a nemá řádek v revisions. */
export function createTestBindings(db: DatabaseSync) {
  db.exec("PRAGMA foreign_keys=ON; BEGIN IMMEDIATE");
  try {
    db.exec(`
    CREATE TABLE revision_material(
      project TEXT NOT NULL, revision INTEGER NOT NULL,
      state TEXT NOT NULL CHECK(state IN ('legacy','none','selected')),
      snapshot TEXT CHECK((state='selected')=(snapshot IS NOT NULL)),
      PRIMARY KEY(project,revision),
      FOREIGN KEY(project,revision) REFERENCES revisions(project,revision)
    ) STRICT;
    INSERT INTO revision_material SELECT project,revision,'legacy',NULL FROM revisions;
    `);
    createWorkingBindings(db);
    db.exec("COMMIT");
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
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
    if (snapshot !== null) decodeMaterialSnapshot(snapshot);
    db.prepare("INSERT INTO revision_material VALUES(?,?,?,?)").run(
      project,
      revision,
      snapshot === null ? "none" : "selected",
      snapshot,
    );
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
      `SELECT a.archive,m.state,m.snapshot FROM (
    SELECT name AS project,1 AS revision,archive FROM projects
    UNION ALL SELECT project,revision,archive FROM revisions
  ) a LEFT JOIN (
 SELECT project,1 AS revision,state,snapshot FROM project_material
 UNION ALL SELECT project,revision,state,snapshot FROM revision_material
 ) m USING(project,revision)
  WHERE a.project=? AND a.revision=?`,
    )
    .get(project, revision);
  if (!row) throw Error("REVISION_MISSING");
  if (row.state === null) throw Error("MATERIAL_BINDING_MISSING");
  return {
    state: row.state,
    archive: Buffer.from(row.archive as Uint8Array),
    material:
      row.snapshot === null
        ? null
        : decodeMaterialSnapshot(String(row.snapshot)),
  };
}
