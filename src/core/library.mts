/** Stabilní kódy oblastí podle kapitoly 3. Jazyk nemění uložené odkazy. */
export const areas = [
  "01",
  "02",
  "03",
  "04",
  "05",
  "06",
  "07",
  "08",
  "09",
  "10",
  "11",
  "12",
  "13",
  "14",
  "15",
  "16",
] as const;
export type Area = (typeof areas)[number];
export interface Reference {
  code: string;
  title: string;
  edition: string | null;
  publisher: string | null;
  year: number | null;
  url: string | null;
  areas: Area[];
  availability: "missing" | "citation" | "full";
  status:
    "unprocessed" | "transcribed" | "verified" | "approved" | "superseded";
  distribution: "unknown" | "restricted" | "permitted";
  evidence: string | null;
  uses: {
    kind: "table" | "formula" | "function";
    target: string;
    location: string;
    scope: string;
  }[];
}

/** Ověří také data načtená z disku. Oprávnění vyžaduje samostatný doklad. */
export function validateReference(r: Reference): void {
  const text = (x: unknown) =>
    typeof x === "string" && x.trim().length > 0 && !x.includes("\0");
  if (
    !text(r.code) ||
    !text(r.title) ||
    ![r.edition, r.publisher, r.url, r.evidence].every(
      (x) => x === null || text(x),
    ) ||
    (r.year !== null &&
      (!Number.isInteger(r.year) || r.year < 1 || r.year > 9999)) ||
    (r.url !== null &&
      (!URL.canParse(r.url) || new URL(r.url).protocol !== "https:")) ||
    !Array.isArray(r.areas) ||
    !r.areas.length ||
    new Set(r.areas).size !== r.areas.length ||
    !r.areas.every((a) => areas.includes(a)) ||
    !["missing", "citation", "full"].includes(r.availability) ||
    ![
      "unprocessed",
      "transcribed",
      "verified",
      "approved",
      "superseded",
    ].includes(r.status) ||
    !["unknown", "restricted", "permitted"].includes(r.distribution) ||
    (r.distribution === "permitted" && !r.evidence) ||
    (["verified", "approved"].includes(r.status) &&
      (!r.edition || r.availability === "missing")) ||
    !Array.isArray(r.uses) ||
    !r.uses.every(
      (u) =>
        ["table", "formula", "function"].includes(u.kind) &&
        [u.target, u.location, u.scope].every(text),
    )
  )
    throw Error("INVALID_REFERENCE");
}

/** Bibliografický odkaz na používané API. Neobsahuje kopii dokumentace ani normové hodnoty. */
export function stepReference(): Reference {
  return {
    code: "occt-wasm",
    title:
      "OpenCascade (OCCT) compiled to WebAssembly with a clean TypeScript API",
    edition: "5.31.0",
    publisher: null,
    year: null,
    url: "https://www.npmjs.com/package/occt-wasm/v/5.31.0",
    areas: ["14"],
    availability: "citation",
    status: "transcribed",
    distribution: "unknown",
    evidence: null,
    uses: ["getSurfaceArea", "getVolume", "getCenterOfMass"].map((name) => ({
      kind: "function",
      target: "measureStep",
      location: "OcctKernel." + name,
      scope: "STEP · 1 solid · ρ = const.",
    })),
  };
}

export interface Citation {
  code: string;
  title: string;
  area: Area;
  edition: string;
  publisher: string;
  year: string;
  url: string;
}

/** Přijme pouze bibliografická pole. Stav ověření, práva ani vazby nelze převzít z formuláře. */
export function personalCitation(input: Citation): Reference {
  const text = (s: string, max: number) => {
    if (typeof s !== "string" || s.length > max || /[\r\n\t]/.test(s))
      throw Error("INVALID_REFERENCE");
    return s.trim();
  };
  const year = text(input.year, 4);
  if (year && !/^[1-9]\d{0,3}$/.test(year)) throw Error("INVALID_REFERENCE");
  const url = text(input.url, 2048);
  if (url && !/^https:\/\//i.test(url)) throw Error("INVALID_REFERENCE");
  const data: Reference = {
    code: text(input.code, 80),
    title: text(input.title, 240),
    areas: [input.area],
    edition: text(input.edition, 100) || null,
    publisher: text(input.publisher, 160) || null,
    year: year ? Number(year) : null,
    url: url || null,
    status: "unprocessed",
    availability: "citation",
    distribution: "unknown",
    evidence: null,
    uses: [],
  };
  validateReference(data);
  return data;
}

/** Předá izolovanému oknu pouze pole, která uživatel může upravit. */
export function citationFields(r: Reference): Citation {
  return {
    code: r.code,
    title: r.title,
    area: r.areas[0]!,
    edition: r.edition ?? "",
    publisher: r.publisher ?? "",
    year: r.year?.toString() ?? "",
    url: r.url ?? "",
  };
}

/** Zachová další oblasti a metadata mimo formulář. Změněný obsah vyžaduje nové ověření. */
export function reviseCitation(
  previous: Reference,
  input: Citation,
): Reference {
  const next = personalCitation(input);
  const fields = citationFields(previous);
  const edited = citationFields(next);
  if (
    (Object.keys(fields) as (keyof Citation)[]).every(
      (key) => fields[key] === edited[key],
    )
  )
    return previous;
  return {
    ...previous,
    code: next.code,
    title: next.title,
    edition: next.edition,
    publisher: next.publisher,
    year: next.year,
    url: next.url,
    areas: [...new Set([edited.area, ...previous.areas.slice(1)])],
    status: "unprocessed",
    distribution:
      previous.distribution === "restricted" ? "restricted" : "unknown",
  };
}

/** Shodné porovnání v úložišti a v izolovaném okně hledání. */
export function fold(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Pro hledání se nepřenášejí doklady, přílohy ani plné znění zdroje. */
export function searchTerms(r: Reference): string[] {
  return [
    r.code,
    r.title,
    r.edition,
    r.publisher,
    r.year?.toString(),
    ...r.uses.flatMap((u) => [u.target, u.location]),
  ].flatMap((value) => (value ? [fold(value)] : []));
}

export type ReferenceResult = Pick<
  Reference,
  "code" | "title" | "areas" | "publisher" | "edition" | "year"
> & { id: string; revision: number; terms: string[] };
