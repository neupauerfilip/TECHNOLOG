import { DatabaseSync } from "node:sqlite";
import { dirname, join } from "node:path";
import { mkdtempSync, rmSync } from "node:fs";
import { backupDatabase, restoreDatabase } from "./database-backup.mts";
import { hasLibrary, installLibraryTables } from "./library.mts";
import { hasMaterialStore, initMaterialStore } from "./material.mts";

type Extension = "library" | "materials";

function install(db: DatabaseSync, extension: Extension) {
  if (!db.isTransaction) throw Error("TRANSACTION_REQUIRED");
  if (extension === "library") installLibraryTables(db);
  else initMaterialStore(db);
  if (
    !hasLibrary(db) ||
    (extension === "materials" && !hasMaterialStore(db)) ||
    db.prepare("PRAGMA integrity_check").get()?.integrity_check !== "ok"
  )
    throw Error("LIBRARY_SETUP");
}

/** Stejnou změnu nejprve provede na nezávislé kopii obnovené z archivu. */
async function rehearse(path: string, archive: string, extension: Extension) {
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
      trial.exec("PRAGMA trusted_schema=OFF; BEGIN IMMEDIATE");
      install(trial, extension);
      trial.exec("COMMIT");
    } finally {
      trial.close();
    }
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

/** Zámek brání jiným zapisovatelům. Otisk hlídá i použití téhož připojení během čekání. */
function checkpoint(db: DatabaseSync) {
  return db
    .prepare(
      "SELECT total_changes() AS writes, schema_version AS version FROM pragma_schema_version",
    )
    .get()!;
}

async function setup(db: DatabaseSync, archive: string, extension: Extension) {
  const path = db.location();
  if (!path || db.isTransaction) throw Error("PROFILE_REQUIRED");
  db.exec("BEGIN IMMEDIATE");
  try {
    const library = hasLibrary(db);
    if (extension === "library" && library) throw Error("LIBRARY_EXISTS");
    if (extension === "materials") {
      if (!library) throw Error("LIBRARY_REQUIRED");
      if (hasMaterialStore(db)) throw Error("MATERIAL_STORE_EXISTS");
    }
    const before = checkpoint(db);
    await rehearse(path, archive, extension);
    const after = checkpoint(db);
    if (
      !db.isTransaction ||
      before.writes !== after.writes ||
      before.version !== after.version
    )
      throw Error("PROFILE_CHANGED");
    install(db, extension);
    db.exec("COMMIT");
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
}

/** Založí knihovnu po zkoušce obnovy. Archiv zůstává i při neúspěchu migrace. */
export function setupLibrary(db: DatabaseSync, archive: string) {
  return setup(db, archive, "library");
}

/**
 * Rozšíří existující knihovnu v testovací kopii profilu.
 * @param db - Samostatné souborové připojení vyhrazené po celou dobu operace.
 * @param archive - Nová cesta k záloze před změnou.
 * @returns Dokončení po potvrzení změny v SQLite.
 * @throws Při konfliktu, chybě kopie, obnovy nebo změny tabulek.
 */
export function setupMaterialStore(db: DatabaseSync, archive: string) {
  return setup(db, archive, "materials");
}
