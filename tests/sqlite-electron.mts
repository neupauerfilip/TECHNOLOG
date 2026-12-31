import assert from "node:assert/strict";
import { utilityProcess } from "electron";
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Spustí jeden úkol a před dalším otevřením počká na ukončení procesu. */
export async function runWorker(
  root: string,
  mode:
    | "autosave"
    | "write"
    | "read"
    | "appendB"
    | "appendC"
    | "history"
    | "conflict"
    | "recover",
): Promise<void> {
  const child = utilityProcess.fork(
    join(import.meta.dirname, "sqlite-worker.mjs"),
    [],
    {
      env: {
        ...process.env,
        TECHNOLOG_TEST_DIR: root,
        TECHNOLOG_TEST_MODE: mode,
      },
      serviceName: "TECHNOLOG SQLite test",
    },
  );
  const timeout = setTimeout(() => child.kill(), 30000);
  try {
    await new Promise<void>((resolve, reject) => {
      child.once("error", () => reject(new Error("SQLITE_WORKER_CRASH")));
      child.once("exit", (code) =>
        code === 0
          ? resolve()
          : reject(new Error(`SQLITE_WORKER_${mode}_EXIT ${code}`)),
      );
    });
  } finally {
    clearTimeout(timeout);
  }
}

/** Ověří oba archivy po ukončení zapisujícího procesu a odstranění vstupních kopií. */
export async function verifyStorage(): Promise<void> {
  const root = mkdtempSync(join(tmpdir(), "TECHNOLOG zkouška-"));
  try {
    const projects = ["v32-45.tech", "v32-46.tech"].map((name) => ({
      name,
      bytes: readFileSync(new URL("../../fixtures/" + name, import.meta.url)),
    }));
    for (const { name, bytes } of projects)
      writeFileSync(join(root, name), bytes, { flag: "wx" });
    await runWorker(root, "write");
    for (const { name } of projects) unlinkSync(join(root, name));
    await runWorker(root, "read");
    for (const { name, bytes } of projects)
      assert.deepEqual(readFileSync(join(root, "restored-" + name)), bytes);
    console.log("ELECTRON SQLITE RESTART OK", process.versions.electron);
  } finally {
    rmSync(root, { recursive: true, force: true, maxRetries: 3 });
  }
}
