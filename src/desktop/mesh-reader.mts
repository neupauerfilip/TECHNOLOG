import { Worker } from "node:worker_threads";

/**
 * Izoluje starší síťový import STEP/IGES pro výběr plochy od rozhraní Electronu.
 * @param bytes - Obsah lokálního souboru.
 * @param iges - Pravda pro IGES, jinak STEP.
 * @param signal - Přerušení při opuštění projektu.
 * @returns Výsledek importéru 0.61 pro původní kontrolu sítě a rovinných ploch.
 * @throws Chybu importu, přerušení nebo překročení limitu 60 s.
 * @remarks Pracovní vlákno nemá přístup k DOM. Nepřijímá cesty ani spustitelný kód.
 */
export async function readMesh(
  bytes: Uint8Array,
  iges: boolean,
  signal: AbortSignal,
): Promise<unknown> {
  signal.throwIfAborted();
  const worker = new Worker(new URL("./mesh.mjs", import.meta.url), {
    workerData: { bytes, iges },
  });
  let timer: NodeJS.Timeout | undefined;
  try {
    return await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new Error("MESH_TIMEOUT")), 60000);
      signal.addEventListener(
        "abort",
        () => reject(new Error("MESH_CANCELLED")),
        { once: true },
      );
      worker.once("error", () => reject(new Error("MESH_FAILED")));
      worker.once("exit", () => reject(new Error("MESH_EXIT")));
      worker.once("message", resolve);
    });
  } finally {
    clearTimeout(timer);
    await worker.terminate();
  }
}
