import type { DatabaseSync } from "node:sqlite";
import { decodeMaterialSnapshot } from "../core/material-snapshot.mts";

/** Doplní tabulky pracovních verzí v transakci inicializace. Existující záznamy nemají známý výběr. */
function createWorkingBindings(db: DatabaseSync) {
  const fields = `state TEXT NOT NULL CHECK(state IN ('legacy','none','selected')),
 snapshot TEXT CHECK((state='selected')=(snapshot IS NOT NULL))`;
  db.exec(`CREATE TABLE project_material(project TEXT PRIMARY KEY REFERENCES projects(name),${fields}) STRICT;
 INSERT INTO project_material SELECT name,'legacy',NULL FROM projects;
 CREATE TABLE draft_material(project TEXT NOT NULL,session TEXT NOT NULL,sequence INTEGER NOT NULL,${fields},
 PRIMARY KEY(project,session),FOREIGN KEY(project,session) REFERENCES drafts(project,session) ON DELETE CASCADE) STRICT;
 INSERT INTO draft_material SELECT project,session,sequence,'legacy',NULL FROM drafts;
 CREATE TABLE conflict_material(id TEXT PRIMARY KEY REFERENCES conflicts(id) ON DELETE CASCADE,${fields}) STRICT;
 INSERT INTO conflict_material SELECT id,'legacy',NULL FROM conflicts;`);
}

/** Vytvoří úplné vazby pro izolovanou kopii či pro srovnávací model v paměti.
 * @param db - Samostatné připojení k databázi projektů bez vazeb.
 * @throws Při konfliktu schématu nebo chybě zápisu vrací všechny změny.
 */
export function createMaterialBindings(db: DatabaseSync) {
  db.exec("PRAGMA foreign_keys=ON; BEGIN IMMEDIATE");
  try {
    installMaterialBindings(db);
    db.exec("COMMIT");
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
}

/** Přidá vazby pro všechny existující archivy bez domýšlení materiálu.
 * @param db - Připojení uvnitř transakce spravované volajícím.
 * @throws Bez transakce nebo při chybě zápisu. Volající vrátí celou transakci.
 */
export function installMaterialBindings(db: DatabaseSync) {
  if (!db.isTransaction) throw Error("TRANSACTION_REQUIRED");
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
}

/** Po ověření struktury a cizích klíčů projde i historické výběry.
 * @param db - Otevřený pracovní obraz s úplnou evidencí materiálu.
 * @throws Při chybějící vazbě, rozdílném pořadí konceptu či neplatné kopii.
 */
export function verifyMaterialBindings(db: DatabaseSync) {
  if (
    db
      .prepare(
        `SELECT 1 FROM revisions LEFT JOIN revision_material USING(project,revision) WHERE state IS NULL
 UNION ALL SELECT 1 FROM projects p LEFT JOIN project_material m ON p.name=m.project WHERE m.state IS NULL
 UNION ALL SELECT 1 FROM conflicts LEFT JOIN conflict_material USING(id) WHERE state IS NULL
 UNION ALL SELECT 1 FROM drafts d LEFT JOIN draft_material m USING(project,session) WHERE m.state IS NULL OR d.sequence<>m.sequence LIMIT 1`,
      )
      .get()
  )
    throw Error("MATERIAL_BINDING_MISSING");
  for (const row of db
    .prepare(
      `SELECT CAST(snapshot AS BLOB) AS bytes FROM (
 SELECT snapshot FROM revision_material UNION ALL SELECT snapshot FROM project_material
 UNION ALL SELECT snapshot FROM conflict_material UNION ALL SELECT snapshot FROM draft_material
 ) WHERE snapshot IS NOT NULL`,
    )
    .iterate()) {
    try {
      const json = new TextDecoder("utf-8", {
        fatal: true,
        ignoreBOM: true,
      }).decode(row.bytes as Uint8Array);
      decodeMaterialSnapshot(json);
    } catch (cause) {
      throw Error("DAMAGED_MATERIAL_SNAPSHOT", { cause });
    }
  }
}
