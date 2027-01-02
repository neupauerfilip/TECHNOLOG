import { inspectMaterialImage } from "../src/storage/database-backup.mts";
import { backup, DatabaseSync } from "node:sqlite";
import { existsSync, linkSync, mkdtempSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
/** Zveřejní teprve prověřený obraz SQLite, bez přepsání existujícího cíle. Pouze pro testy. */
export async function restoreTestImage(source: string, target: string) {
  const dir = mkdtempSync(join(dirname(target), ".restore-test-"));
  const image = join(dir, "candidate.sqlite");
  try {
    const reader = new DatabaseSync(source, { readOnly: true });
    try {
      await backup(reader, image);
    } finally {
      reader.close();
    }
    inspectMaterialImage(image);
    if (["-wal", "-shm", "-journal"].some((s) => existsSync(target + s)))
      throw Error("DATABASE_SIDECAR");
    linkSync(image, target);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
