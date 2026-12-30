import type { Measures } from "../geometry/protocol.mts";
import { cs, en } from "../i18n/desktop.mts";

/** Snapshot měření pro obrazovku a dokument bez přístupu k otevřenému projektu. */
export type MeasurementReport = Readonly<{
  version: 1;
  source: string;
  method: "OCCT BRepGProp · occt-wasm 5.31.0";
  scope: "oneUniformSolid";
  units: Readonly<{ area: "mm²"; volume: "mm³"; center: "mm" }>;
  values: Readonly<
    Omit<Measures, "center"> & { center: Readonly<Measures["center"]> }
  >;
}>;

/**
 * Zachová přesnost ověřených dat z protokolu STEP nezávisle na změnách v editoru.
 * @param source - Jméno původního souboru.
 * @param values - Měření po ověření odpovědi výpočetního procesu.
 * @returns Neměnný podklad pro výstup v libovolném podporovaném jazyce.
 */
export function measurementReport(
  source: string,
  values: Measures,
): MeasurementReport {
  return Object.freeze({
    version: 1 as const,
    source,
    method: "OCCT BRepGProp · occt-wasm 5.31.0" as const,
    scope: "oneUniformSolid" as const,
    units: Object.freeze({ area: "mm²", volume: "mm³", center: "mm" } as const),
    values: Object.freeze({
      ...values,
      center: Object.freeze({ ...values.center }),
    }),
  });
}

/**
 * Připraví řádky náhledu bez změny výpočtu či globálního jazyka editoru.
 * @param report - Snímek výsledků a zdroje.
 * @param language - Jazyk tohoto výstupu.
 * @returns Řádky výsledků, původ a podmínky výpočtu.
 */
export function renderMeasurement(
  report: MeasurementReport,
  language: "cs" | "en",
) {
  const text = language === "en" ? en : cs;
  const format = new Intl.NumberFormat(language, {
    maximumSignificantDigits: 9,
  });
  const { values: m, units } = report;
  return {
    source: report.source,
    method: report.method,
    scope: text.oneUniformSolid,
    lines: [
      text.area + " " + format.format(m.area) + " " + units.area,
      text.volume + " " + format.format(m.volume) + " " + units.volume,
      text.center +
        " (X, Y, Z) = (" +
        [m.center.x, m.center.y, m.center.z]
          .map((v) => format.format(v))
          .join("; ") +
        ") " +
        units.center,
    ],
  };
}
