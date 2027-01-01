import { utilityProcess } from "electron";
import { join } from "node:path";
import type { Command } from "../storage/project-commands.mts";

/** Předává požadavky samostatnému procesu bez zpřístupnění databáze stránce. */
export function connectProjects(profile: string) {
  const child = utilityProcess.fork(
    join(import.meta.dirname, "project-worker.mjs"),
    [],
    { serviceName: "TECHNOLOG SQLite" },
  );
  const pending = new Map<
    number,
    { resolve: (value: unknown) => void; reject: (reason: Error) => void }
  >();
  let id = 0;
  let closed = false;
  const close = () => {
    closed = true;
    for (const p of pending.values()) p.reject(Error("PROJECT_PROCESS_EXIT"));
    pending.clear();
  };
  child.once("exit", close);
  child.once("error", close);
  child.on("message", ({ id, ok, value, error }) => {
    const listener = pending.get(id);
    pending.delete(id);
    if (ok) listener?.resolve(value);
    else listener?.reject(Error(error));
  });
  const ready = new Promise<void>((resolve, reject) => {
    child.once("spawn", resolve);
    child.once("exit", () => reject(Error("PROJECT_START_FAILED")));
    child.once("error", () => reject(Error("PROJECT_START_FAILED")));
  });
  return {
    async request<T>(
      command: Command | { kind: "setupLibrary" | "setupMaterials" },
    ): Promise<T> {
      await ready;
      if (closed) throw Error("PROJECT_PROCESS_EXIT");
      const key = ++id;
      try {
        return await new Promise<T>((resolve, reject) => {
          pending.set(key, { resolve: (value) => resolve(value as T), reject });
          child.postMessage({
            id: key,
            path: join(profile, "projects.sqlite"),
            command,
          });
        });
      } finally {
        pending.delete(key);
      }
    },
    close: () => {
      close();
      child.kill();
    },
  };
}
