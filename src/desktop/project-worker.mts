import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { dirname, join } from "node:path";
import { setupLibrary, setupMaterialStore } from "../storage/library-setup.mts";
import { executeProject, type Command } from "../storage/project-commands.mts";

/** Název zálohy vytváří proces sám, bez cesty z uživatelského rozhraní. */
async function setup(path: string, materials: boolean) {
  const archive = join(
    dirname(path),
    (materials ? "before-materials-" : "before-library-") +
      randomUUID() +
      ".techbackup",
  );
  const db = new DatabaseSync(path, { timeout: 5000 });
  try {
    db.exec("PRAGMA trusted_schema=OFF");
    if (materials) await setupMaterialStore(db, archive);
    else await setupLibrary(db, archive);
    return archive;
  } finally {
    db.close();
  }
}

let queue = Promise.resolve();
// Přijímá jedině zprávy z hlavního procesu vývojové aplikace.
process.parentPort.on("message", ({ data }: Electron.MessageEvent) => {
  const { id, path, command } = data as {
    id: number;
    path: string;
    command: Command | { kind: "setupLibrary" } | { kind: "setupMaterials" };
  };
  queue = queue.then(async () => {
    try {
      process.parentPort.postMessage({
        id,
        ok: true,
        value:
          command.kind === "setupLibrary" || command.kind === "setupMaterials"
            ? await setup(path, command.kind === "setupMaterials")
            : executeProject(path, command),
      });
    } catch (error) {
      process.parentPort.postMessage({
        id,
        ok: false,
        error: error instanceof Error ? error.message : "FAILED",
      });
    }
  });
});
