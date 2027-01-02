import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { appendRevision } from "./revisions.mts";

/** Při založení úložiště připraví místo pro každou odmítnutou pracovní kopii zvlášť. */
export function createConflictTable(db: DatabaseSync): void {
  db.exec(`CREATE TABLE conflicts(
   id TEXT PRIMARY KEY,
   project TEXT NOT NULL REFERENCES projects(name),
   base INTEGER NOT NULL CHECK(base>=1),
   archive BLOB NOT NULL CHECK(length(archive)>0)
 ) STRICT`);
}

/** Výsledek předá volajícímu až po potvrzení všech změn. */
function write<T>(db: DatabaseSync, operation: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = operation();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
}

type SaveResult =
  { kind: "revision"; revision: number } | { kind: "conflict"; id: string };

/** Uloží novou revizi nebo odloží změny z již překonané verze mimo historii.
 * @throws Při neexistujícím základu nebo chybě zápisu. Volající musí ponechat práci otevřenou.
 */
export function saveRevisionOrConflict(
  db: DatabaseSync,
  project: string,
  base: number,
  archive: Uint8Array,
): SaveResult {
  return write(db, () => stageRevisionOrConflict(db, project, base, archive));
}

/** Zapíše archiv v otevřené transakci, aby mohl volající připojit údaje ke stejnému výsledku.
 * @param db - Připojení s transakcí řízenou volajícím.
 * @param project - Název projektu.
 * @param base - Číslo načtené revize.
 * @param archive - Celý archiv projektu.
 * @returns Identifikace revize nebo odložené kopie platná až po potvrzení transakce.
 * @throws Bez transakce, při neplatném základu nebo chybě zápisu.
 */
export function stageRevisionOrConflict(
  db: DatabaseSync,
  project: string,
  base: number,
  archive: Uint8Array,
): SaveResult {
  if (!db.isTransaction) throw Error("TRANSACTION_REQUIRED");
  const revision = appendRevision(db, project, base, archive);
  if (revision !== null) return { kind: "revision", revision };
  if (
    base !== 1 &&
    !db
      .prepare("SELECT 1 FROM revisions WHERE project=? AND revision=?")
      .get(project, base)
  )
    throw new RangeError("UNKNOWN_BASE");
  const id = randomUUID();
  db.prepare(
    "INSERT INTO conflicts(id,project,base,archive) VALUES(?,?,?,?)",
  ).run(id, project, base, archive);
  return { kind: "conflict", id };
}

/** Vrátí pouze přehled pro výběr kopie bez načtení archivů do paměti. */
export function pendingConflicts(db: DatabaseSync, project: string) {
  return db
    .prepare("SELECT id,base FROM conflicts WHERE project=? ORDER BY rowid")
    .all(project)
    .map((row) => {
      if (typeof row.id !== "string" || typeof row.base !== "number")
        throw new Error("INVALID_CONFLICT");
      return { id: row.id, base: row.base };
    });
}

/** Přenese jednu odloženou verzi do samostatného projektu bez přepsání existujícího jména.
 * @throws Při kolizi jména nebo neznámé kopii. Při chybě zůstane kopie zachována.
 */
export function saveConflictAs(
  db: DatabaseSync,
  id: string,
  name: string,
): void {
  if (!name.trim()) throw new RangeError("EMPTY_PROJECT_NAME");
  write(db, () => stageConflictCopy(db, id, name));
}

/** Přenese konflikt uvnitř společné transakce. Volající odpovídá za potvrzení nebo vrácení změn.
 * @param db - Připojení s otevřenou transakcí.
 * @param id - Identifikátor odložené verze.
 * @param name - Nový název projektu.
 * @throws Bez transakce, při neplatném jménu, kolizi nebo chybějící kopii.
 */
export function stageConflictCopy(
  db: DatabaseSync,
  id: string,
  name: string,
): void {
  if (!db.isTransaction) throw Error("TRANSACTION_REQUIRED");
  if (!name.trim()) throw new RangeError("EMPTY_PROJECT_NAME");
  const result = db
    .prepare(
      "INSERT INTO projects(name,archive) SELECT ?,archive FROM conflicts WHERE id=?",
    )
    .run(name.trim(), id);
  if (result.changes !== 1) throw new Error("UNKNOWN_CONFLICT");
  db.prepare("DELETE FROM conflicts WHERE id=?").run(id);
}
