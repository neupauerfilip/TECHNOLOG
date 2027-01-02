import { DatabaseSync } from "node:sqlite";
import { dirname, join } from "node:path";
import { mkdtempSync, rmSync } from "node:fs";
import {
  backupDatabase,
  restoreDatabase,
  backupMaterialDatabase,
  restoreProfileDatabase,
} from "./database-backup.mts";
import { hasLibrary, installLibraryTables } from "./library.mts";
import { hasMaterialStore, initMaterialStore } from "./material.mts";
import {
  installMaterialBindings,
  verifyMaterialBindings,
} from "./material-bindings.mts";

type Extension = "library" | "materials" | "bindings";

/** Změní strukturu pouze uvnitř existující transakce a zkontroluje její integritu. */
function install(db: DatabaseSync, extension: Extension) {
  if (!db.isTransaction) throw Error("TRANSACTION_REQUIRED");
  if (extension === "library") installLibraryTables(db);
  else if (extension === "materials") initMaterialStore(db);
  else {
    installMaterialBindings(db);
    verifyMaterialBindings(db);
  }
  if (
    (extension !== "bindings" && !hasLibrary(db)) ||
    db.prepare("PRAGMA foreign_key_check").get() ||
    (extension === "materials" && !hasMaterialStore(db)) ||
    db.prepare("PRAGMA integrity_check").get()?.integrity_check !== "ok"
  )
    throw Error("LIBRARY_SETUP");
}

/** Stejnou změnu nejprve provede na nezávislé kopii obnovené z archivu. */
async function rehearse(
  path: string,
  archive: string,
  extension: Extension,
  signal?: AbortSignal,
) {
  const reader = new DatabaseSync(path, { readOnly: true });
  try {
    await backupDatabase(reader, archive, signal);
  } finally {
    reader.close();
  }
  const folder = mkdtempSync(join(dirname(path), ".technolog-setup-"));
  try {
    const restored = join(folder, "trial.sqlite");
    await restoreDatabase(archive, restored, signal);
    const trial = new DatabaseSync(restored);
    try {
      trial.exec("PRAGMA trusted_schema=OFF; BEGIN IMMEDIATE");
      install(trial, extension);
      trial.exec("COMMIT");
      if (extension === "bindings") {
        const next = join(folder, "trial.techbackup");
        await backupMaterialDatabase(trial, next, signal);
        await restoreProfileDatabase(
          next,
          join(folder, "verified.sqlite"),
          signal,
        );
      }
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
      "SELECT total_changes() AS writes, schema_version AS version, user_version AS profile, data_version AS external FROM pragma_schema_version, pragma_user_version, pragma_data_version",
    )
    .get()!;
}

/** Pod zámkem provede zkoušku na obnovené kopii a následně potvrdí změnu v profilu. */
async function setup(
  db: DatabaseSync,
  archive: string,
  extension: Extension,
  signal?: AbortSignal,
) {
  signal?.throwIfAborted();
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
    if (extension === "bindings") {
      if (
        db
          .prepare(
            "SELECT 1 FROM sqlite_schema WHERE name IN ('project_material','revision_material','draft_material','conflict_material')",
          )
          .get()
      )
        throw Error("BINDINGS_EXIST");
      if (library !== hasMaterialStore(db)) throw Error("INCOMPLETE_LIBRARY");
    }
    const before = checkpoint(db);
    await rehearse(path, archive, extension, signal);
    signal?.throwIfAborted();
    const after = checkpoint(db);
    if (
      !db.isTransaction ||
      before.writes !== after.writes ||
      before.version !== after.version ||
      before.profile !== after.profile ||
      before.external !== after.external
    )
      throw Error("PROFILE_CHANGED");
    install(db, extension);
    signal?.throwIfAborted();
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

/** Aktivuje evidenci materiálu výhradně v odděleném profilu po ověření obou formátů.
 * @param db - Vyhrazené souborové připojení k profilu bez knihovny nebo s kompletní knihovnou.
 * @param archive - Nová cesta k trvalé záloze verze 1 před aktivací.
 * @param signal - Volitelné přerušení před potvrzením transakce.
 * @returns Dokončení až po potvrzení všech vazeb.
 * @throws Při konfliktu, opakování, neúplné knihovně, přerušení nebo chybě zálohy, obnovy či zápisu.
 */
export function setupMaterialBindings(
  db: DatabaseSync,
  archive: string,
  signal?: AbortSignal,
) {
  return setup(db, archive, "bindings", signal);
}
