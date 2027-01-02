import type { MaterialSnapshot } from "./material-snapshot.mts";
import { matchMaterial } from "./material.mts";

/** Role jsou nezávislé. Nevybraný materiál neznamená nulovou hodnotu vlastnosti. */
export interface MaterialRoles {
  workpiece?: MaterialSnapshot | null;
  tool?: MaterialSnapshot | null;
  insert?: {
    material: MaterialSnapshot;
    grade: string;
    coating: string | null;
    edgeGeometry: string;
  } | null;
}
/** Vyhodnotí právě jeden výsledek s kladnými vstupy. Nedrží předchozí hodnotu.
 * @param inputs - Pojmenované veličiny s kladnými konečnými hodnotami, null nebo undefined znamená nezadáno.
 * @param compute - Výpočet volaný pouze pro úplné vstupy, výjimky předává volajícímu.
 * @returns Kladný výsledek, seznam chybějících a neplatných vstupů nebo stav mimo obor.
 * @remarks Nepoužívat pro souřadnice, úchylky ani veličiny připouštějící nulu.
 */
export function positiveResult<K extends string>(
  inputs: Record<K, number | null | undefined>,
  compute: (values: Record<K, number>) => number,
) {
  const keys = Object.keys(inputs) as K[];
  const missing = keys.filter((k) => inputs[k] == null);
  const invalid = keys.filter(
    (k) =>
      inputs[k] != null && (!Number.isFinite(inputs[k]) || inputs[k]! <= 0),
  );
  if (missing.length || invalid.length)
    return { status: "unavailable", missing, invalid } as const;
  const value = compute(inputs as Record<K, number>);
  if (!Number.isFinite(value) || value <= 0)
    return { status: "outOfRange" } as const;
  return { status: "calculated", value } as const;
}

/** Výukový model homogenního plechu konstantní tloušťky. Pouze výslovně zvolená hustota.
 * @param geometry - Čistá plocha v mm² a tloušťka v mm, obě kladné.
 * @param roles - Ověřené kopie vlastností. Využívá pouze hustotu součásti v kg/m³.
 * @returns Nezávislé výsledky objemu v mm³ a hmotnosti v kg. Interval se nepřevádí na bod.
 * @remarks Objem hranolu V = S × t. Z definice hustoty m = ρ × V / 10⁹ pro V v mm³.
 * Přesnost i platnost výsledku závisí na zadaném zdroji. Nezaručuje ověření dat.
 * @throws Při neplatné struktuře předané karty nebo dotazu.
 */
export function sheetResults(
  geometry: { areaMm2?: number | null; thicknessMm?: number | null },
  roles: MaterialRoles,
) {
  const { areaMm2, thicknessMm } = geometry;
  const volumeMm3 = positiveResult(
    { areaMm2, thicknessMm },
    (v) => v.areaMm2 * v.thicknessMm,
  );
  const part = roles.workpiece;
  const density = part?.card.records.find((r) => r.property === "density");
  const size = part?.query.size;
  const eligible =
    part &&
    density &&
    (!size || (size.kind === "thickness" && size.mm === thicknessMm)) &&
    matchMaterial(part.card, "density", part.query).status === "single";
  const densityKgM3 =
    eligible && density.value.kind !== "guaranteed"
      ? density.value.amount
      : null;
  const massKg = positiveResult(
    { areaMm2, thicknessMm, densityKgM3 },
    (v) => (v.areaMm2 * v.thicknessMm * v.densityKgM3) / 1e9,
  );
  return { volumeMm3, massKg };
}
