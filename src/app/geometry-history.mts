import type { Measures } from "../geometry/protocol.mts";

/** Obsah STEP vlastní datová vrstva. Historie uchovává jen stabilní odkazy. */
type ShapeRef = { readonly source: string; readonly measures: Measures };
type State = {
  readonly target: ShapeRef | null;
  readonly current: ShapeRef | null;
};
type Role = keyof State;
type Pending = {
  readonly revision: number;
  readonly role: Role;
  readonly source: string;
};

/** Historie potvrzených změn jednoho projektu, nezávislá na UI i na úložišti. */
export class GeometryHistory {
  #states: State[] = [{ target: null, current: null }];
  #cursor = 0;
  #revision = 0;
  #pending: Pending | null = null;

  /** @returns Číslo stavu pro ověření výsledku i po návratu zpět. */
  get revision(): number {
    return this.#revision;
  }
  /** @returns Oddělená kopie geometrie cíle a aktuálního mezistavu. */
  get state(): State {
    return structuredClone(this.#states[this.#cursor]!);
  }
  /**
   * Zahájí rozpracovanou změnu bez přepsání potvrzených dat.
   * @param role - Cílový díl nebo rozpracovaný obrobek.
   * @param source - Stabilní identifikátor neměnného zdroje v projektu.
   * @returns Vazba požadavku na revizi a konkrétní vstup.
   * @throws TypeError při prázdném identifikátoru.
   */
  begin(role: Role, source: string): Pending {
    if (!source.trim()) throw new TypeError("EMPTY_SOURCE");
    this.#pending = Object.freeze({ role, source, revision: ++this.#revision });
    return this.#pending;
  }
  /** Zruší návrh i možnost jeho dodatečného potvrzení. */
  cancel(): void {
    this.#pending = null;
    ++this.#revision;
  }
  /**
   * Po souhlasu uloží výsledek pro aktivní zdroj a zruší následnou větev.
   * @param token - Původní návrh z begin.
   * @param result - Hodnoty ověřené GeometrySession v mm, mm² a mm³.
   * @returns Zda šlo o stále platný návrh.
   * @remarks Nejvýše 60 kroků zpět stejně jako v editor.js. Přílohy se nekopírují.
   */
  confirm(token: Pending, result: Measures): boolean {
    if (token !== this.#pending) return false;
    const next = {
      ...this.#states[this.#cursor]!,
      [token.role]: { source: token.source, measures: structuredClone(result) },
    };
    this.#states.splice(this.#cursor + 1, Infinity, next);
    if (this.#states.length > 61) this.#states.shift();
    this.#cursor = this.#states.length - 1;
    this.cancel();
    return true;
  }
  /**
   * Pohyb v historii zneplatní nedokončený požadavek při každém skutečném přechodu.
   * @param direction - Zpět nebo znovu.
   * @returns Zda došlo k přechodu.
   */
  move(direction: "undo" | "redo"): boolean {
    const next = this.#cursor + (direction === "undo" ? -1 : 1);
    if (next < 0 || next >= this.#states.length) return false;
    this.cancel();
    this.#cursor = next;
    return true;
  }
}
