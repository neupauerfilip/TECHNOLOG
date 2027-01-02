import type { Reference } from "./library.mts";
import {
  matchMaterial,
  materialUnits,
  validateMaterialInput,
  type MaterialCard,
  type MaterialQuery,
  type Property,
} from "./material.mts";

/** Výběr obsahuje požadované veličiny a podmínky, nikdy dodané číselné výsledky. */
export interface MaterialSelection {
  id: string;
  revision: number;
  properties: Property[];
  query: MaterialQuery;
}
type Citation = Pick<
  Reference,
  | "code"
  | "title"
  | "publisher"
  | "year"
  | "edition"
  | "availability"
  | "status"
  | "distribution"
> & { id: string; revision: number };
export interface MaterialSnapshot {
  format: "TECHNOLOG-MATERIAL/1";
  id: string;
  revision: number;
  query: MaterialQuery;
  card: MaterialCard;
  citations: Citation[];
}

function only(value: object, keys: string[]) {
  if (
    !value ||
    Object.getPrototypeOf(value) !== Object.prototype ||
    Object.keys(value).some((k) => !keys.includes(k))
  )
    throw Error("SNAPSHOT_FIELDS");
}
function checkSelection({
  id,
  revision,
  properties,
  query,
}: MaterialSelection) {
  if (
    typeof id !== "string" ||
    !/^personal:[a-zA-Z0-9_-]+$/.test(id) ||
    !Number.isSafeInteger(revision) ||
    revision < 1
  )
    throw Error("MATERIAL_KEY");
  if (
    !Array.isArray(properties) ||
    !properties.length ||
    properties.length > Object.keys(materialUnits).length ||
    new Set(properties).size !== properties.length ||
    !properties.every(
      (p) => typeof p === "string" && Object.hasOwn(materialUnits, p),
    )
  )
    throw Error("SNAPSHOT_PROPERTIES");
  if (!query || Object.getPrototypeOf(query) !== Object.prototype)
    throw Error("MATERIAL_SCOPE");
  if (query.size !== undefined) only(query.size, ["kind", "mm"]);
}

/** Vrátí pouze jednoznačná data v pořadí vyžádaných vlastností. Žádné automatické volby mezí. */
function select(card: MaterialCard, selection: MaterialSelection) {
  checkSelection(selection);
  validateMaterialInput(card);
  const records = selection.properties.map((property) => {
    const match = matchMaterial(card, property, selection.query);
    if (match.status === "missing") throw Error("SNAPSHOT_MISSING");
    if (match.status === "incomplete") throw Error("SNAPSHOT_INCOMPLETE");
    if (match.status === "choose") throw Error("SNAPSHOT_AMBIGUOUS");
    const record = match.records[0]!;
    if (!record.source) throw Error("SNAPSHOT_UNREFERENCED");
    return record;
  });
  return { name: card.name, designations: card.designations, records };
}

/**
 * Vytvoří samostatný text JSON. Pozdější změny objektů se do něj nepromítají.
 * @param selection - Přesná revize a podmínky výběru.
 * @param card - Úplná karta načtená pro požadovanou revizi.
 * @param lookup - Čtení přesné revize citace ve stejné transakci.
 * @returns Verze 1 bez příloh, neveřejných dokladů a nesouvisejících vlastností.
 * @throws Při chybějícím či nejednoznačném údaji nebo nedostupné revizi.
 */
export function encodeMaterialSnapshot(
  selection: MaterialSelection,
  card: MaterialCard,
  lookup: (id: string, revision: number) => Reference | undefined,
): string {
  const subset = select(card, selection);
  const citations: Citation[] = [];
  for (const { source } of subset.records) {
    const { id, revision } = source!;
    if (citations.some((c) => c.id === id && c.revision === revision)) continue;
    const ref = lookup(id, revision);
    if (!ref) throw Error("MATERIAL_SOURCE_MISSING");
    const {
      code,
      title,
      publisher,
      year,
      edition,
      availability,
      status,
      distribution,
    } = ref;
    citations.push({
      id,
      revision,
      code,
      title,
      publisher,
      year,
      edition,
      availability,
      status,
      distribution,
    });
  }
  const data: MaterialSnapshot = {
    format: "TECHNOLOG-MATERIAL/1",
    id: selection.id,
    revision: selection.revision,
    query: selection.query,
    card: subset,
    citations,
  };
  const json = JSON.stringify(data);
  decodeMaterialSnapshot(json);
  return json;
}

function text(value: unknown) {
  return typeof value === "string" && !!value.trim() && !value.includes("\0");
}

/** Ověří vnitřní konzistenci kopie offline. Nepotvrzuje odbornou správnost ani původ dat. */
export function decodeMaterialSnapshot(json: string): MaterialSnapshot {
  const data: MaterialSnapshot = JSON.parse(json);
  if (data?.format !== "TECHNOLOG-MATERIAL/1") throw Error("SNAPSHOT_FORMAT");
  only(data, ["format", "id", "revision", "query", "card", "citations"]);
  const { id, revision, query, card, citations } = data;
  validateMaterialInput(card);
  select(card, {
    id,
    revision,
    query,
    properties: card.records.map((r) => r.property),
  });
  if (!Array.isArray(citations) || citations.length > card.records.length)
    throw Error("SNAPSHOT_CITATION");
  for (const c of citations) {
    only(c, [
      "id",
      "revision",
      "code",
      "title",
      "edition",
      "publisher",
      "year",
      "availability",
      "status",
      "distribution",
    ]);
    if (
      !text(c.code) ||
      !text(c.title) ||
      !(c.publisher === null || text(c.publisher)) ||
      !(c.edition === null || text(c.edition)) ||
      (c.year !== null &&
        (!Number.isInteger(c.year) || c.year < 1 || c.year > 9999)) ||
      !["missing", "citation", "full"].includes(c.availability) ||
      ![
        "unprocessed",
        "transcribed",
        "verified",
        "approved",
        "superseded",
      ].includes(c.status) ||
      (["verified", "approved"].includes(c.status) &&
        (!c.edition || c.availability === "missing")) ||
      !["permitted", "restricted", "unknown"].includes(c.distribution) ||
      !card.records.some(
        (r) => r.source?.id === c.id && r.source?.revision === c.revision,
      )
    )
      throw Error("SNAPSHOT_CITATION");
  }
  for (const { source } of card.records) {
    if (
      citations.filter(
        (c) => c.id === source!.id && c.revision === source!.revision,
      ).length !== 1
    )
      throw Error("SNAPSHOT_CITATION");
  }
  return data;
}
