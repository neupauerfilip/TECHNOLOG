import { DatabaseSync } from "node:sqlite";
import { dirname, join } from "node:path";
import { mkdtempSync, rmSync } from "node:fs";
import { backupDatabase, restoreDatabase } from "./database-backup.mts";
import { hasLibrary, initLibrary, installLibraryTables } from "./library.mts";

/** Před změnou tabulek vyzkouší skutečnou obnovu na nezávislé kopii. */
async function rehearse(path: string, archive: string) {
  const reader = new DatabaseSync(path, { readOnly: true });
  try {
    await backupDatabase(reader, archive);
  } finally {
    reader.close();
  }
  const folder = mkdtempSync(join(dirname(path), ".technolog-setup-"));
  try {
    const restored = join(folder, "trial.sqlite");
    await restoreDatabase(archive, restored);
    const trial = new DatabaseSync(restored);
    try {
      initLibrary(trial);
      if (
        !hasLibrary(trial) ||
        trial.prepare("PRAGMA integrity_check").get()?.integrity_check !== "ok"
      )
        throw Error("LIBRARY_TRIAL");
    } finally {
      trial.close();
    }
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

/** Drží zámek zápisu od vytvoření zálohy po potvrzení změny. Archiv zůstává i při neúspěchu migrace. */
export async function setupLibrary(
  db: DatabaseSync,
  archive: string,
): Promise<void> {
  const path = db.location();
  if (!path || db.isTransaction) throw Error("PROFILE_REQUIRED");
  db.exec("BEGIN IMMEDIATE");
  try {
    if (hasLibrary(db)) throw Error("LIBRARY_EXISTS");
    await rehearse(path, archive);
    installLibraryTables(db);
    if (
      !hasLibrary(db) ||
      db.prepare("PRAGMA integrity_check").get()?.integrity_check !== "ok"
    )
      throw Error("LIBRARY_SETUP");
    db.exec("COMMIT");
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
}
