import { quantity, type Quantity } from "../core/units.mts";

/** Omezení velikosti pro první izolovanou úlohu, nezmění limity webového importu. */
export const maxStepBytes = 32 * 1024 * 1024;
type Ticket = { version: 1; revision: number; id: number };
export type Request = Ticket & { step: Uint8Array };
export type Measures = {
  area: Quantity<"mm2">;
  volume: Quantity<"mm3">;
  center: { x: Quantity<"mm">; y: Quantity<"mm">; z: Quantity<"mm"> };
};
export type Reply = Ticket & { units: "mm"; result: Measures };

/**
 * Rozliší zprávu od skaláru a pole.
 * @param value - Hodnota přijatá po serializaci.
 * @returns Zda lze kontrolovat pojmenovaná pole.
 */
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
/**
 * Ověří verzi a čísla požadavku před přijetím zprávy.
 * @param value - Neověřená data z procesu.
 * @returns Identifikátory bez příloh a dalších polí.
 * @throws TypeError při neznámé verzi nebo neplatném čísle.
 */
function ticket(value: unknown): Ticket {
  if (!record(value) || value.version !== 1) throw new TypeError("BAD_VERSION");
  const { revision, id } = value;
  if (
    typeof revision !== "number" ||
    !Number.isSafeInteger(revision) ||
    revision < 0 ||
    typeof id !== "number" ||
    !Number.isSafeInteger(id) ||
    id < 1
  )
    throw new TypeError("BAD_TICKET");
  return { version: 1, id, revision };
}
/**
 * Ověří binární přenos samostatného STEP Part 21 před voláním OCCT.
 * @param value - Zpráva včetně obsahu souboru, bez cesty do systému.
 * @returns Identifikace a data pro import.
 * @throws TypeError pro neplatnou hlavičku, typ, velikost či verzi.
 * @remarks Kontrola obálky sama neověřuje geometrii. Tu zpracovává oddělený proces.
 */
export function request(value: unknown): Request {
  if (
    !record(value) ||
    !(value.step instanceof Uint8Array) ||
    value.step.byteLength > maxStepBytes
  )
    throw new TypeError("BAD_STEP");
  const step = value.step,
    decoder = new TextDecoder();
  if (
    !decoder
      .decode(step.subarray(0, 128))
      .trimStart()
      .startsWith("ISO-10303-21;") ||
    !decoder.decode(step.subarray(-128)).trimEnd().endsWith("END-ISO-10303-21;")
  )
    throw new TypeError("BAD_STEP");
  return { ...ticket(value), step };
}
/** Jeden aktuální výpočet na otevřený projekt. */
export class GeometrySession {
  #id = 0;
  #active: Ticket | null = null;
  /**
   * Zahájí nový výpočet a zneplatní starší po úspěšném ověření dat.
   * @param revision - Nezáporná revize vstupní geometrie.
   * @param step - Obsah jednoho STEP souboru.
   * @returns Zpráva s novým číslem.
   * @throws TypeError při neplatných datech.
   */
  begin(revision: number, step: Uint8Array): Request {
    const msg = request({ version: 1, id: ++this.#id, revision, step });
    this.#active = { version: 1, id: msg.id, revision };
    return msg;
  }
  /** Zneplatní čekající výsledek při změně geometrie nebo zavření projektu. */
  cancel(): void {
    this.#active = null;
  }
  /**
   * Přijme pouze první platný výsledek posledního požadavku.
   * @param value - Zpráva z výpočetního procesu.
   * @param currentRevision - Aktuální revize vstupu projektu.
   * @returns Vlastnosti tělesa, při staré či opakované odpovědi null.
   * @throws TypeError nebo RangeError při chybě verze, jednotek či hodnot.
   */
  accept(value: unknown, currentRevision: number): Measures | null {
    if (!this.#active) return null;
    if (this.#active.revision !== currentRevision) {
      this.cancel();
      return null;
    }
    const key = ticket(value);
    if (key.id !== this.#active.id || key.revision !== currentRevision)
      return null;
    if (
      !record(value) ||
      value.units !== "mm" ||
      !record(value.result) ||
      !record(value.result.center)
    )
      throw new TypeError("BAD_RESULT");
    const { area, volume, center } = value.result;
    const result = {
      area: quantity(area, "mm2"),
      volume: quantity(volume, "mm3"),
      center: {
        x: quantity(center.x, "mm"),
        y: quantity(center.y, "mm"),
        z: quantity(center.z, "mm"),
      },
    };
    if (!result.area || !result.volume) throw new RangeError("EMPTY_SOLID");
    this.cancel();
    return result;
  }
}
