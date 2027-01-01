import { executeProject, type Command } from "../storage/project-commands.mts";

// Přijímá jedině zprávy z hlavního procesu vývojové aplikace.
process.parentPort.on("message", ({ data }: Electron.MessageEvent) => {
  const { id, path, command } = data as {
    id: number;
    path: string;
    command: Command;
  };
  try {
    process.parentPort.postMessage({
      id,
      ok: true,
      value: executeProject(path, command),
    });
  } catch (error) {
    process.parentPort.postMessage({
      id,
      ok: false,
      error: error instanceof Error ? error.message : "FAILED",
    });
  }
});
