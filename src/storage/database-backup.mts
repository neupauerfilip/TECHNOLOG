import { createHash } from "node:crypto";
import { backup, DatabaseSync } from "node:sqlite";
import {
  createReadStream,
  createWriteStream,
  existsSync,
  linkSync,
  mkdtempSync,
  openSync,
  closeSync,
  readSync,
  rmSync,
  statSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { pipeline } from "node:stream/promises";
import { createProjectStore } from "./projects.mts";
import { initLibrary } from "./library.mts";
import {
  hasMaterialStore,
  initMaterialStore,
  verifyMaterialHistory,
} from "./material.mts";
import { validateReference } from "../core/library.mts";
import { readDraft } from "./drafts.mts";
import {
  createMaterialBindings,
  verifyMaterialBindings,
} from "./material-bindings.mts";

const signatures = {
  1: Buffer.from("TECHNOLOG-DATABASE/1\n"),
  2: Buffer.from("TECHNOLOG-DATABASE/2\n"),
};
type Version = keyof typeof signatures;
const digestSize = 32;

/** Porovná i indexy a omezení s čistou instalací. Cizí triggery a pohledy nejsou součástí formátu. */
function schema(db: DatabaseSync) {
  return JSON.stringify(
    db
      .prepare(
        "SELECT type,name,tbl_name,sql FROM sqlite_schema ORDER BY type,name",
      )
      .all(),
  );
}

/** Ověří uzavřenou pracovní kopii ještě před jejím předáním uživateli. */
function inspect(path: string, version: Version) {
  const db = new DatabaseSync(path, { readOnly: true });
  const model = new DatabaseSync(":memory:");
  try {
    db.exec("PRAGMA trusted_schema=OFF");
    if (db.prepare("PRAGMA user_version").get()?.user_version !== 4)
      throw Error(version === 1 ? "PROJECT_SCHEMA" : "UNKNOWN_SCHEMA");
    createProjectStore(model);
    const library = !!db
      .prepare(
        "SELECT 1 FROM sqlite_schema WHERE name='library_meta' AND type='table'",
      )
      .get();
    if (library) initLibrary(model);
    const materials = hasMaterialStore(db);
    if (version === 2 && library !== materials) throw Error("UNKNOWN_SCHEMA");
    if (materials) initMaterialStore(model);
    if (version === 2) createMaterialBindings(model);
    if (schema(model) !== schema(db)) throw Error("UNKNOWN_SCHEMA");
    if (
      db.prepare("PRAGMA integrity_check").get()?.integrity_check !== "ok" ||
      db.prepare("PRAGMA foreign_key_check").get()
    )
      throw Error("DAMAGED_DATABASE");
    if (library) {
      if (materials) verifyMaterialHistory(db);
      const versions = db.prepare("SELECT version FROM library_meta").all();
      if (versions.length !== 1 || versions[0]?.version !== 1)
        throw Error("LIBRARY_SCHEMA");
      let last: unknown,
        expected = 0;
      for (const row of db
        .prepare(
          "SELECT id,revision,data FROM library_sources ORDER BY id,revision",
        )
        .iterate()) {
        if (row.id !== last) {
          last = row.id;
          expected = 0;
        }
        if (row.revision !== ++expected) throw Error("REFERENCE_HISTORY");
        validateReference(JSON.parse(String(row.data)));
      }
    }
    if (
      db
        .prepare(
          "SELECT project FROM revisions GROUP BY project HAVING max(revision)<>count(*)+1",
        )
        .get() ||
      db
        .prepare(
          `SELECT 1 FROM (SELECT project,base FROM drafts UNION ALL SELECT project,base FROM conflicts) AS item
 WHERE base>1 AND NOT EXISTS(SELECT 1 FROM revisions WHERE project=item.project AND revision=item.base)`,
        )
        .get()
    )
      throw Error("PROJECT_HISTORY");
    for (const row of db
      .prepare("SELECT project,session FROM drafts")
      .iterate())
      readDraft(db, String(row.project), String(row.session));
    if (version === 2) verifyMaterialBindings(db);
    return {
      library,
      projects: Number(
        db.prepare("SELECT count(*) AS n FROM projects").get()?.n,
      ),
    };
  } finally {
    model.close();
    db.close();
  }
}

/** Ověří uzavřenou rozšířenou pracovní kopii ještě před přenosem do profilu.
 * @param path - Cesta k obrazu SQLite bez hlavičky kontejneru.
 * @returns Počet projektů a přítomnost knihovny.
 * @throws Při neznámém schématu nebo porušení vazeb a integrity.
 */
export function inspectMaterialImage(path: string) {
  return inspect(path, 2);
}

/** Přenese obraz po blocích. Verze 2 zahrnuje do součtu i hlavičku.
 * @param input - Zdrojový soubor.
 * @param output - Nový soubor ve vyhrazeném adresáři.
 * @param restore - Rozbalení při obnově, jinak vytvoření kontejneru.
 * @param allowed - Verze zápisu nebo nejvyšší podporovaná verze čtení.
 * @param signal - Volitelné přerušení přenosu.
 * @returns Skutečná verze formátu.
 * @throws Při chybě přenosu, verze nebo kontrolního součtu.
 */
async function transfer(
  input: string,
  output: string,
  restore: boolean,
  allowed: Version,
  signal?: AbortSignal,
) {
  let version = allowed;
  const hash = createHash("sha256");
  const size = statSync(input).size;
  const start = restore ? signatures[1].length : 0;
  const end = size - 1 - (restore ? digestSize : 0);
  if (end < start) throw Error("TRUNCATED_DATABASE");
  const digest = Buffer.alloc(digestSize);
  if (restore) {
    const fd = openSync(input, "r");
    try {
      const header = Buffer.alloc(signatures[1].length);
      if (readSync(fd, header, 0, header.length, 0) !== header.length)
        throw Error("BACKUP_FORMAT");
      if (header.equals(signatures[1])) version = 1;
      else if (allowed === 2 && header.equals(signatures[2])) version = 2;
      else throw Error("BACKUP_FORMAT");
      if (readSync(fd, digest, 0, digestSize, end + 1) !== digestSize)
        throw Error("TRUNCATED_DATABASE");
    } finally {
      closeSync(fd);
    }
  }
  const signature = signatures[version];
  if (version === 2) hash.update(signature);
  await pipeline(
    createReadStream(input, { start, end }),
    async function* (chunks: AsyncIterable<Buffer>) {
      if (!restore) yield signature;
      for await (const chunk of chunks) {
        hash.update(chunk);
        yield chunk;
      }
      const actual = hash.digest();
      if (!restore) yield actual;
      else if (!actual.equals(digest)) throw Error("BACKUP_CHECKSUM");
    },
    createWriteStream(output, { flags: "wx", mode: 0o600, flush: true }),
    { signal },
  );
  return version;
}

/** Cílový název vzniká jedinou operací až po ověření, nikdy nepřepíše existující soubor. */
async function stage(
  source: DatabaseSync | string,
  target: string,
  allowed: Version,
  signal?: AbortSignal,
) {
  signal?.throwIfAborted();
  const dir = mkdtempSync(join(dirname(target), ".technolog-"));
  const image = join(dir, "database.sqlite");
  const bundle = join(dir, "archive.techbackup");
  try {
    const restore = typeof source === "string";
    let version = allowed;
    if (restore) version = await transfer(source, image, true, allowed, signal);
    else {
      if (source.isTransaction) throw Error("ACTIVE_TRANSACTION");
      await backup(source, image);
    }
    const summary = inspect(image, version);
    if (!restore) await transfer(image, bundle, false, version, signal);
    signal?.throwIfAborted();
    if (
      restore &&
      ["-wal", "-shm", "-journal"].some((s) => existsSync(target + s))
    )
      throw Error("DATABASE_SIDECAR");
    linkSync(restore ? image : bundle, target);
    return summary;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Záloha celé databáze včetně potvrzených změn v žurnálu WAL. */
export function backupDatabase(
  db: DatabaseSync,
  target: string,
  signal?: AbortSignal,
) {
  return stage(db, target, 1, signal);
}

/** Obnova do nového souboru bez přepnutí nebo otevření aktivního profilu. */
export function restoreDatabase(
  archive: string,
  target: string,
  signal?: AbortSignal,
) {
  return stage(archive, target, 1, signal);
}

/** Vytvoří zálohu verze 2 pouze z ověřené databáze s materiálovými vazbami.
 * @param db - Připojení mimo otevřenou transakci.
 * @param target - Nový soubor .techbackup.
 * @param signal - Volitelné přerušení.
 * @returns Počet projektů a přítomnost knihovny.
 * @throws Při neplatném obrazu, kolizi názvu nebo selhání přenosu.
 */
export function backupMaterialDatabase(
  db: DatabaseSync,
  target: string,
  signal?: AbortSignal,
) {
  return stage(db, target, 2, signal);
}

/** Rozbalí podporovanou zálohu do nového souboru bez přepnutí nebo migrace profilu.
 * @param archive - Soubor .techbackup verze 1 nebo 2.
 * @param target - Neobsazená cesta k SQLite v odděleném profilu.
 * @param signal - Volitelné přerušení.
 * @returns Počet projektů a přítomnost knihovny.
 * @throws Při neznámé verzi, porušení integrity nebo obsazeném cíli.
 */
export function restoreProfileDatabase(
  archive: string,
  target: string,
  signal?: AbortSignal,
) {
  return stage(archive, target, 2, signal);
}
