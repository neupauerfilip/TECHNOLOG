import type { DatabaseSync } from "node:sqlite";
import {
  materialUnits,
  type Property,
  validateMaterial,
  type MaterialCard,
} from "../core/material.mts";
import { hasLibrary, readReference } from "./library.mts";

/**
 * Dohledá přesné revize z karty. Nenačítá náhradní vydání a nezakládá knihovnu.
 * @param db - Připojení ke společné knihovně.
 * @param card - Karta k ověření, bez zápisu do profilu.
 * @returns Pro každý řádek rozliší chybějící odkaz, nedostupnou revizi a nalezený zdroj.
 */
export function materialSources(db: DatabaseSync, card: MaterialCard) {
  validateMaterial(card);
  return card.records.map(({ source }) => {
    if (!source) return { status: "unreferenced" } as const;
    const entry = readReference(db, source.id, source.revision);
    return entry
      ? ({ status: "found", entry } as const)
      : ({ status: "missing" } as const);
  });
}

/** Volitelná tabulka pouze pro izolované testovací kopie knihovny. */
export function initMaterialStore(db: DatabaseSync) {
  if (!hasLibrary(db)) throw Error("LIBRARY_REQUIRED");
  db.exec(`CREATE TABLE library_materials_v1(
 id TEXT NOT NULL CHECK(id GLOB 'personal:?*'),
 revision INTEGER NOT NULL CHECK(revision>0),
 data TEXT NOT NULL CHECK(json_valid(data)),
 created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(id,revision)
 ) STRICT, WITHOUT ROWID`);
}

/** Rozpozná rozšíření bez změny starého profilu. */
export function hasMaterialStore(db: DatabaseSync) {
  return !!db
    .prepare(
      "SELECT 1 FROM sqlite_schema WHERE name='library_materials_v1' AND type='table'",
    )
    .get();
}

function checkKey(id: string, revision: number) {
  if (
    !/^personal:[a-zA-Z0-9_-]+$/.test(id) ||
    !Number.isSafeInteger(revision) ||
    revision < 1
  )
    throw Error("MATERIAL_KEY");
}

/** U neodkazovaného údaje zůstává zdroj prázdný. Existující odkaz musí být dohledatelný. */
function checkSources(db: DatabaseSync, card: MaterialCard) {
  if (materialSources(db, card).some((s) => s.status === "missing"))
    throw Error("MATERIAL_SOURCE_MISSING");
}

/**
 * Připojí revizi bez přepisu předchozího znění.
 * @param db - Pracovní kopie s rozšířením pro materiály.
 * @param id - Identifikátor osobní karty.
 * @param previous - Poslední známá revize, nula pro novou kartu.
 * @param card - Úplná data nové revize.
 * @returns Číslo vložené revize.
 * @throws Při konfliktu, chybějícím podkladu nebo neplatných údajích.
 */
export function saveMaterial(
  db: DatabaseSync,
  id: string,
  previous: number,
  card: MaterialCard,
) {
  const revision = previous + 1;
  checkKey(id, revision);
  db.exec("BEGIN IMMEDIATE");
  try {
    if (!hasMaterialStore(db)) throw Error("MATERIAL_STORE_REQUIRED");
    validateMaterial(card);
    const data = JSON.stringify(card);
    checkSources(db, JSON.parse(data));
    const result = db
      .prepare(
        `INSERT INTO library_materials_v1(id,revision,data)
 SELECT ?,?,? WHERE (SELECT coalesce(max(revision),0) FROM library_materials_v1 WHERE id=?)=?`,
      )
      .run(id, revision, data, id, previous);
    if (!result.changes) throw Error("MATERIAL_CONFLICT");
    db.exec("COMMIT");
    return revision;
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
}

/** Načte přesnou revizi karty. Chybějící tabulka ve starším profilu se nezakládá. */
export function readMaterial(
  db: DatabaseSync,
  id: string,
  revision: number,
): MaterialCard | undefined {
  checkKey(id, revision);
  if (!hasMaterialStore(db)) return undefined;
  const row = db
    .prepare("SELECT data FROM library_materials_v1 WHERE id=? AND revision=?")
    .get(id, revision);
  if (!row) return undefined;
  const card: MaterialCard = JSON.parse(String(row.data));
  validateMaterial(card);
  return card;
}

/** Před přijetím zálohy ověří návaznost všech verzí a vazby na původní citace. */
export function verifyMaterialHistory(db: DatabaseSync) {
  let last = "",
    expected = 0;
  for (const row of db
    .prepare(
      "SELECT id,revision,data FROM library_materials_v1 ORDER BY id,revision",
    )
    .iterate()) {
    const id = String(row.id);
    if (id !== last) {
      last = id;
      expected = 0;
    }
    checkKey(id, Number(row.revision));
    if (row.revision !== ++expected) throw Error("MATERIAL_HISTORY");
    checkSources(db, JSON.parse(String(row.data)));
  }
}

/** Metadata pro seznam. Do okna neposíláme hodnoty vlastností ani přílohy. */
function summaries(db: DatabaseSync, id?: string) {
  if (!hasLibrary(db) || !hasMaterialStore(db)) return [];
  if (id !== undefined) checkKey(id, 1);
  const selection =
    id === undefined
      ? "JOIN (SELECT id,max(revision) AS revision FROM library_materials_v1 GROUP BY id) USING(id,revision) ORDER BY name,id"
      : "WHERE id=? ORDER BY revision DESC";
  const statement =
    db.prepare(`SELECT id, revision, created, json_extract(data,'$.name') AS name,
 json_extract(data,'$.designations') AS marks,
 (SELECT json_group_array(DISTINCT json_extract(value,'$.property')) FROM json_each(data,'$.records')) AS properties
 FROM library_materials_v1 ${selection}`);
  return statement.all(...(id === undefined ? [] : [id])).map((row) => {
    const key = String(row.id),
      revision = Number(row.revision);
    checkKey(key, revision);
    const designations: MaterialCard["designations"] = JSON.parse(
      String(row.marks),
    );
    const properties: Property[] = JSON.parse(String(row.properties));
    if (
      typeof row.name !== "string" ||
      !Array.isArray(designations) ||
      !properties.every(
        (p) => typeof p === "string" && Object.hasOwn(materialUnits, p),
      )
    )
      throw Error("MATERIAL_CARD");
    validateMaterial({ name: row.name, designations, records: [] });
    return {
      id: key,
      revision,
      name: row.name,
      created: String(row.created),
      designations: designations.map(({ system, code }) => ({ system, code })),
      properties,
    };
  });
}

/** Seznam zahrnuje pouze poslední revizi každé karty. */
export function materialIndex(db: DatabaseSync) {
  return summaries(db);
}
export type MaterialSummary = ReturnType<typeof materialIndex>[number];

/** Historii načítáme jen pro vybranou kartu v pořadí od nejnovější revize. */
export function materialHistory(db: DatabaseSync, id: string) {
  return summaries(db, id);
}

/** Detail pro izolované zobrazení bez příloh, odkazů na soubory a interních dokladů. */
export function materialDetail(db: DatabaseSync, id: string, revision: number) {
  if (!hasLibrary(db)) return undefined;
  const card = readMaterial(db, id, revision);
  if (!card) return undefined;
  const sources = materialSources(db, card).map((result) => {
    if (result.status !== "found") return result;
    const { code, title, edition, year, status } = result.entry.data;
    return {
      status: "found",
      code,
      title,
      edition,
      year,
      verification: status,
    } as const;
  });
  return { card, revision, sources };
}
export type MaterialDetail = NonNullable<ReturnType<typeof materialDetail>>;
