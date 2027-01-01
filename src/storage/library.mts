import type { DatabaseSync } from "node:sqlite";
import {
  stepReference,
  validateReference,
  type Reference,
  type Area,
} from "../core/library.mts";

export type Entry = { id: string; revision: number; data: Reference };
const base: Entry = {
  id: "base:occt-wasm:5.31.0",
  revision: 1,
  data: stepReference(),
};
function decode(row: Record<string, unknown>): Entry {
  const data: Reference = JSON.parse(String(row.data));
  validateReference(data);
  return { id: String(row.id), revision: Number(row.revision), data };
}

function requireProjects(db: DatabaseSync) {
  if (
    db.prepare("PRAGMA user_version").get()?.user_version !== 4 ||
    !db
      .prepare(
        "SELECT 1 FROM sqlite_schema WHERE name='projects' AND type='table'",
      )
      .get()
  )
    throw Error("PROJECT_SCHEMA");
}

/** Pouze explicitní inicializace v testovacím profilu. Schéma projektů zůstává na verzi 4. */
export function initLibrary(db: DatabaseSync): void {
  requireProjects(db);
  db.exec("BEGIN IMMEDIATE");
  try {
    installLibraryTables(db);
    db.exec("COMMIT");
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
}

function requireSchema(db: DatabaseSync): void {
  const versions = db.prepare("SELECT version FROM library_meta").all();
  if (versions.length !== 1 || versions[0]?.version !== 1)
    throw Error("LIBRARY_SCHEMA");
}

/** Zapíše novou osobní revizi pouze při shodě s verzí otevřenou uživatelem. */
export function saveReference(
  db: DatabaseSync,
  id: string,
  previous: number,
  data: Reference,
): number {
  requireSchema(db);
  validateReference(data);
  if (
    !/^personal:[a-zA-Z0-9_-]+$/.test(id) ||
    !Number.isSafeInteger(previous) ||
    previous < 0 ||
    previous === Number.MAX_SAFE_INTEGER
  )
    throw Error("INVALID_REFERENCE_KEY");
  const result = db
    .prepare(
      `INSERT INTO library_sources(id,revision,data)
 SELECT ?,?,? WHERE (SELECT coalesce(max(revision),0) FROM library_sources WHERE id=?)=? AND (SELECT version FROM library_meta)=1`,
    )
    .run(id, previous + 1, JSON.stringify(data), id, previous);
  if (!result.changes) throw Error("REFERENCE_CONFLICT");
  return previous + 1;
}

/** Vrátí konkrétní historický podklad, bez tiché náhrady novější revizí. */
export function readReference(
  db: DatabaseSync,
  id: string,
  revision: number,
): Entry | undefined {
  const personal = hasLibrary(db);
  if (id === base.id) return revision === 1 ? structuredClone(base) : undefined;
  if (!personal) return undefined;
  const row = db
    .prepare(
      "SELECT id,revision,data FROM library_sources WHERE id=? AND revision=?",
    )
    .get(id, revision);
  return row ? decode(row) : undefined;
}

/** Starší profil v4 může být bez knihovny. Částečné schéma není prázdná knihovna. */
export function hasLibrary(db: DatabaseSync): boolean {
  requireProjects(db);
  const objects = db
    .prepare(
      "SELECT type FROM sqlite_schema WHERE name IN ('library_meta','library_sources')",
    )
    .all();
  if (!objects.length) return false;
  if (objects.length !== 2 || objects.some((o) => o.type !== "table"))
    throw Error("LIBRARY_SCHEMA");
  requireSchema(db);
  return true;
}

function fold(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Prohledá základ a poslední osobní revize včetně vazeb na konkrétní výpočty. */
export function findReferences(
  db: DatabaseSync,
  query = "",
  area?: Area,
): Entry[] {
  const personal = hasLibrary(db);
  const needle = fold(query.trim());
  const rows = personal
    ? db
        .prepare(
          `SELECT id,revision,data FROM library_sources JOIN
 (SELECT id,max(revision) AS revision FROM library_sources GROUP BY id) USING(id,revision) ORDER BY id`,
        )
        .all()
    : [];
  return [structuredClone(base), ...rows.map(decode)].filter(
    ({ data: r }) =>
      (!area || r.areas.includes(area)) &&
      [
        r.code,
        r.title,
        r.edition,
        r.publisher,
        ...r.uses.flatMap((u) => [u.target, u.location]),
      ].some((s) => s && fold(s).includes(needle)),
  );
}

/** Pouze uvnitř transakce inicializace nebo ověřeného přechodu profilu. */
export function installLibraryTables(db: DatabaseSync): void {
  if (!db.isTransaction) throw Error("TRANSACTION_REQUIRED");
  db.exec(
    `CREATE TABLE IF NOT EXISTS library_meta(version INTEGER PRIMARY KEY) STRICT`,
  );
  const versions = db.prepare("SELECT version FROM library_meta").all();
  if (!versions.length) {
    db.exec(`CREATE TABLE library_sources(
 id TEXT NOT NULL CHECK(id GLOB 'personal:?*'),
 revision INTEGER NOT NULL CHECK(revision>0),
 data TEXT NOT NULL CHECK(json_valid(data)),
 created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(id,revision)
 ) STRICT, WITHOUT ROWID;
 INSERT INTO library_meta VALUES(1)`);
  } else if (versions.length !== 1 || versions[0]?.version !== 1)
    throw Error("LIBRARY_SCHEMA");
  db.prepare(
    "SELECT id,revision,data,created FROM library_sources LIMIT 0",
  ).all();
}
