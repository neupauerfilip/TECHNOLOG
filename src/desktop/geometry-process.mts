import { utilityProcess } from "electron";
import { fileURLToPath } from "node:url";
import { GeometrySession, type Measures } from "../geometry/protocol.mts";

/** Izolace úloh po jednom projektu. Každý požadavek má samostatný proces. */
export class GeometryProcess {
  #session = new GeometrySession();
  #abort: AbortController | null = null;

  /** Zastaví aktuální proces a zabrání přijetí již odeslaného výsledku. */
  cancel(): void {
    this.#session.cancel();
    this.#abort?.abort();
    this.#abort = null;
  }

  /**
   * Spustí OCCT mimo hlavní vlákno a zruší předchozí požadavek projektu.
   * @param step - Obsah jednoho STEP souboru.
   * @param revision - Číslo vstupní revize.
   * @param current - Čtení aktuální revize při převzetí výsledku.
   * @returns Vlastnosti v mm, mm² a mm³, při zrušení nebo zastarání null.
   * @throws Chybu přenosu, importu, procesu nebo překročení limitu 60 s.
   * @remarks Proces nemá přístup k projektu přes rozhraní zpráv. Izolace pádu není bezpečnostní sandbox pro cizí kód.
   */
  async measure(
    step: Uint8Array,
    revision: number,
    current: () => number,
  ): Promise<Measures | null> {
    this.cancel();
    const input = this.#session.begin(revision, step);
    const abort = new AbortController();
    this.#abort = abort;
    const child = utilityProcess.fork(
      fileURLToPath(new URL("./worker.mjs", import.meta.url)),
      [],
      { stdio: "ignore", serviceName: "TECHNOLOG OCCT" },
    );
    let timeout: NodeJS.Timeout | undefined;
    try {
      const reply: unknown = await new Promise<unknown>((resolve, reject) => {
        abort.signal.addEventListener("abort", () => resolve(null), {
          once: true,
        });
        timeout = setTimeout(() => reject(new Error("STEP_TIMEOUT")), 60000);
        child.once("exit", () => reject(new Error("STEP_EXIT")));
        child.once("error", () => reject(new Error("STEP_CRASH")));
        child.once("message", resolve);
        child.once("spawn", () => {
          if (abort.signal.aborted) {
            child.kill();
            return;
          }
          try {
            child.postMessage(input);
          } catch {
            reject(new Error("STEP_SEND"));
          }
        });
      });
      if (abort.signal.aborted) return null;
      if (typeof reply === "object" && reply !== null && "error" in reply)
        throw new Error("STEP_FAILED");
      return this.#session.accept(reply, current());
    } finally {
      clearTimeout(timeout);
      child.kill();
      if (this.#abort === abort) {
        this.#session.cancel();
        this.#abort = null;
      }
    }
  }
}
