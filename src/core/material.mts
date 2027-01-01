/** První sada veličin. Každý řádek uchovává jednotku i po serializaci. */
export const materialUnits = {
  Rm: "MPa",
  ReH: "MPa",
  ReL: "MPa",
  Rp02: "MPa",
  shearStrength: "MPa",
  density: "kg/m³",
  E: "MPa",
  G: "MPa",
  A: "%",
  Z: "%",
} as const;
export type Property = keyof typeof materialUnits;
type Measured = {
  [K in Property]: { property: K; unit: (typeof materialUnits)[K] };
}[Property];
type Dimension = "thickness" | "wallThickness" | "diameter" | "width";
type Bound = { mm: number; inclusive: boolean };
type Scope = {
  manufacturer?: string;
  variant?: string;
  state?: string;
  form?: string;
  orientation?: string;
  cycle?: string;
  temperatureC?: number;
  gauge?: string;
};
export type MaterialQuery = Scope & { size?: { kind: Dimension; mm: number } };
export type MaterialRecord = Measured & {
  scope: Scope & {
    size?: { kind: Dimension; lower: Bound | null; upper: Bound | null };
  };
  value:
    | { kind: "guaranteed"; min: number | null; max: number | null }
    | {
        kind: "typical" | "experimental" | "model" | "indicative";
        amount: number;
      };
  source: { id: string; revision: number; location: string } | null;
};
export interface MaterialCard {
  name: string;
  designations: { system: string; code: string }[];
  records: MaterialRecord[];
}
const fields = [
  "manufacturer",
  "variant",
  "state",
  "form",
  "orientation",
  "cycle",
  "gauge",
  "temperatureC",
] as const;
const dimensions = ["thickness", "wallThickness", "diameter", "width"];
function text(x: unknown) {
  return (
    typeof x === "string" && x.trim() === x && x.length > 0 && !x.includes("\0")
  );
}
function checkScope(scope: Scope) {
  for (const [key, value] of Object.entries(scope)) {
    if (key === "size") continue;
    if (
      key === "temperatureC"
        ? !Number.isFinite(value) || Number(value) < -273.15
        : !fields.some((field) => field === key) || !text(value)
    )
      throw Error("MATERIAL_SCOPE");
  }
}
function checkRange(size: MaterialRecord["scope"]["size"]) {
  if (size === undefined) return;
  const { lower, upper, kind } = size;
  if (!dimensions.includes(kind) || (!lower && !upper))
    throw Error("MATERIAL_RANGE");
  for (const bound of [lower, upper]) {
    if (
      bound !== null &&
      (!Number.isFinite(bound.mm) ||
        bound.mm < 0 ||
        typeof bound.inclusive !== "boolean")
    )
      throw Error("MATERIAL_RANGE");
  }
  if (
    upper?.mm === 0 ||
    (lower &&
      upper &&
      (lower.mm > upper.mm ||
        (lower.mm === upper.mm && !(lower.inclusive && upper.inclusive))))
  )
    throw Error("MATERIAL_RANGE");
}

/**
 * Ověří lokální kartu bez odhadování chybějících údajů. Vlastnost bez hodnoty nemá řádek.
 * @param card - Rozpracovaná karta v interních jednotkách.
 * @throws Při neslučitelných jednotkách, neplatné mezi nebo neúplném odkazu.
 */
export function validateMaterial(card: MaterialCard): void {
  if (
    !text(card.name) ||
    !Array.isArray(card.designations) ||
    !card.designations.every((d) => text(d.system) && text(d.code)) ||
    !Array.isArray(card.records)
  )
    throw Error("MATERIAL_CARD");
  for (const row of card.records) {
    const { property, unit, scope, value, source } = row;
    if (
      !Object.hasOwn(materialUnits, property) ||
      materialUnits[property] !== unit
    )
      throw Error("MATERIAL_UNIT");
    checkScope(scope);
    checkRange(scope.size);
    if (property === "A" && !scope.gauge) throw Error("MATERIAL_GAUGE");
    if (
      source !== null &&
      (!text(source.id) ||
        !Number.isSafeInteger(source.revision) ||
        source.revision < 1 ||
        !text(source.location))
    )
      throw Error("MATERIAL_SOURCE");
    if (value.kind === "guaranteed") {
      if (
        (value.min === null && value.max === null) ||
        (value.min !== null && value.max !== null && value.min > value.max) ||
        "amount" in value
      )
        throw Error("MATERIAL_LIMITS");
    } else if (
      !["typical", "experimental", "model", "indicative"].includes(
        value.kind,
      ) ||
      "min" in value ||
      "max" in value
    )
      throw Error("MATERIAL_KIND");
    const amounts =
      value.kind === "guaranteed"
        ? [value.min, value.max].filter((v) => v !== null)
        : [value.amount];
    for (const n of amounts) {
      if (
        !Number.isFinite(n) ||
        n < 0 ||
        (n === 0 && ["density", "E", "G"].includes(property)) ||
        (property === "Z" && n > 100)
      )
        throw Error("MATERIAL_AMOUNT");
    }
  }
}

/**
 * Vyhledá kandidáty bez výběru technologické hodnoty. Neúplné podmínky nesmí skrýt další shodu.
 * @param card - Jedna karta bez automatické záměny značek.
 * @param property - Veličina požadovaná uživatelem.
 * @param query - Známé podmínky, rozměr v mm a teplota ve °C.
 * @returns Stav a odpovídající záznamy v původním pořadí.
 */
export function matchMaterial(
  card: MaterialCard,
  property: Property,
  query: MaterialQuery,
) {
  validateMaterial(card);
  checkScope(query);
  const size = query.size;
  if (
    size !== undefined &&
    (!dimensions.includes(size.kind) ||
      !Number.isFinite(size.mm) ||
      size.mm <= 0)
  )
    throw Error("MATERIAL_SIZE");
  const records = card.records.filter((row) => {
    if (row.property !== property) return false;
    const s = row.scope;
    if (
      fields.some(
        (k) =>
          s[k] !== undefined && query[k] !== undefined && s[k] !== query[k],
      )
    )
      return false;
    if (!s.size || !size) return true;
    const { kind, lower, upper } = s.size;
    return (
      kind === size.kind &&
      (!lower ||
        size.mm > lower.mm ||
        (size.mm === lower.mm && lower.inclusive)) &&
      (!upper ||
        size.mm < upper.mm ||
        (size.mm === upper.mm && upper.inclusive))
    );
  });
  const missing = records.some(
    ({ scope }) =>
      (scope.size && !size) ||
      fields.some((k) => scope[k] !== undefined && query[k] === undefined),
  );
  const status = !records.length
    ? "missing"
    : missing
      ? "incomplete"
      : records.length > 1
        ? "choose"
        : "single";
  return { status, records } as const;
}

/** Povolí jen pole formuláře. Stav ověření, ID karty a revizi spravuje databázový proces. */
export function validateMaterialInput(card: MaterialCard) {
  function only(obj: object, keys: string[]) {
    if (
      !obj ||
      Object.getPrototypeOf(obj) !== Object.prototype ||
      Object.keys(obj).some((k) => !keys.includes(k))
    )
      throw Error("MATERIAL_FIELDS");
  }
  only(card, ["name", "designations", "records"]);
  validateMaterial(card);
  for (const d of card.designations) only(d, ["code", "system"]);
  for (const r of card.records) {
    only(r, ["property", "unit", "scope", "value", "source"]);
    only(r.scope, [...fields, "size"]);
    if (r.scope.size) {
      only(r.scope.size, ["kind", "lower", "upper"]);
      for (const limit of [r.scope.size.lower, r.scope.size.upper])
        if (limit) only(limit, ["mm", "inclusive"]);
    }
    only(
      r.value,
      r.value.kind === "guaranteed"
        ? ["kind", "min", "max"]
        : ["kind", "amount"],
    );
    if (r.source) only(r.source, ["id", "revision", "location"]);
  }
}
