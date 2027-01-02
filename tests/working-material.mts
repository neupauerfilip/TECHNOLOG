import type { DatabaseSync } from "node:sqlite";
import {
  stageRevisionOrConflict,
  stageConflictCopy,
} from "../src/storage/conflicts.mts";
import { saveDraft, type Draft } from "../src/storage/drafts.mts";
import { decodeMaterialSnapshot } from "../src/core/material-snapshot.mts";

/** Doplní jen testovací databázi v transakci inicializace. Existující záznamy nemají známý výběr. */
export function createWorkingBindings(db: DatabaseSync) {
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

/** Ověří volbu a potvrdí archiv i vazbu společně. Výjimka vrací obě změny. */
function write<T>(db: DatabaseSync, operation: () => T): T {
  db.exec("PRAGMA foreign_keys=ON; BEGIN IMMEDIATE");
  try {
    const result = operation();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
}

/** Rozliší dosud nevybraný materiál od platné kopie. Neplatný JSON odmítne. */
function choice(json: string | null) {
  if (json !== null) decodeMaterialSnapshot(json);
  return json === null ? "none" : "selected";
}

/** Přenese výběr pouze při přijetí pořadového čísla konceptu. */
export function saveWorkingDraft(
  db: DatabaseSync,
  draft: Draft,
  json: string | null,
) {
  return write(db, () => {
    if (!saveDraft(db, draft)) return false;
    db.prepare(
      `INSERT INTO draft_material VALUES(?,?,?,?,?)
 ON CONFLICT(project,session) DO UPDATE SET sequence=excluded.sequence,state=excluded.state,snapshot=excluded.snapshot`,
    ).run(draft.project, draft.session, draft.sequence, choice(json), json);
    return true;
  });
}

/** Uloží pracovní archiv a jeho vlastní volbu na přidělenou revizi nebo ID konfliktu. */
export function saveWorkingVersion(
  db: DatabaseSync,
  draft: Draft,
  json: string | null,
) {
  return write(db, () => {
    const { project, base, archive } = draft;
    const result = stageRevisionOrConflict(db, project, base, archive);
    if (result.kind === "revision")
      db.prepare("INSERT INTO revision_material VALUES(?,?,?,?)").run(
        project,
        result.revision,
        choice(json),
        json,
      );
    else
      db.prepare("INSERT INTO conflict_material VALUES(?,?,?)").run(
        result.id,
        choice(json),
        json,
      );
    return result;
  });
}

/** Přenese i stav historické kopie. Při selhání zůstává původní konflikt s vazbou. */
export function copyWorkingConflict(
  db: DatabaseSync,
  id: string,
  name: string,
) {
  write(db, () => {
    const row = db
      .prepare("SELECT state,snapshot FROM conflict_material WHERE id=?")
      .get(id);
    if (!row) throw Error("MATERIAL_BINDING_MISSING");
    if (row.snapshot !== null) decodeMaterialSnapshot(String(row.snapshot));
    stageConflictCopy(db, id, name);
    db.prepare("INSERT INTO project_material VALUES(?,?,?)").run(
      name.trim(),
      String(row.state),
      row.snapshot === null ? null : String(row.snapshot),
    );
  });
}
