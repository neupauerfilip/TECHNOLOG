import type { DatabaseSync } from "node:sqlite";

/** Přidá tabulku historie při založení nové databáze s tabulkou projects. Volající řídí transakci. */
export function createRevisionTable(db: DatabaseSync): void {
  db.exec(`CREATE TABLE revisions(
    project TEXT NOT NULL REFERENCES projects(name),
    revision INTEGER NOT NULL CHECK(revision>1),
    archive BLOB NOT NULL CHECK(length(archive)>0),
    PRIMARY KEY(project,revision)
  ) STRICT`);
}

/** Přidá snímek pouze nad aktuální revizí. Původní archiv má číslo 1.
 * @param base - Číslo načtené revize, nezávislé na označení ve výkresu.
 * @returns Číslo nové revize, nebo null při konfliktu. Kontrola i zápis tvoří jeden příkaz.
 * @throws Při neplatném vstupu, neexistujícím projektu nebo chybě SQLite. Vyžaduje zapnuté cizí klíče.
 */
export function appendRevision(
  db: DatabaseSync,
  project: string,
  base: number,
  archive: Uint8Array,
): number | null {
  if (
    !Number.isSafeInteger(base) ||
    base < 1 ||
    base === Number.MAX_SAFE_INTEGER ||
    !archive.byteLength
  )
    throw new RangeError("INVALID_REVISION");
  const next = base + 1;
  const result = db
    .prepare(
      `INSERT INTO revisions(project,revision,archive)
    SELECT ?,?,? WHERE ? = COALESCE(
      (SELECT MAX(revision) FROM revisions WHERE project=?),1
    )`,
    )
    .run(project, next, archive, base, project);
  return result.changes === 1 ? next : null;
}
