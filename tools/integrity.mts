import { UnconfirmedExit } from "./startup.mts";
import { createHash } from "node:crypto";
import { createReadStream, lstatSync, readdirSync } from "node:fs";
import { join } from "node:path";

/**
 * Změří obsah testovací instalace včetně relativních názvů a bez sledování odkazů.
 * @param root - Adresář sestavení nebo instalace.
 * @returns Deterministický seznam souborů s otisky SHA-256 pro místní porovnání.
 * @throws Při nepřístupném souboru, odkazu nebo neúplném balíčku.
 */
export async function inventory(root: string): Promise<string> {
  const paths: string[] = [];
  function walk(dir: string) {
    const path = join(root, dir);
    const item = lstatSync(path);
    if (item.isDirectory()) {
      for (const entry of readdirSync(path))
        walk(dir ? dir + "/" + entry : entry);
    } else if (item.isFile()) paths.push(dir);
    else throw new Error("Unsupported installation entry");
  }
  walk("");
  if (
    !paths.includes("TECHNOLOG.exe") ||
    !paths.includes("resources/app/package.json")
  )
    throw new Error("Incomplete installation");
  const rows = [];
  for (const file of paths.sort()) {
    const hash = createHash("sha256");
    for await (const block of createReadStream(join(root, file)))
      hash.update(block);
    rows.push([file, hash.digest("hex")]);
  }
  return JSON.stringify(rows);
}

type Build = { folder: string; reference: string };
/**
 * Vybere první shodnou instalaci před spuštěním. Při chybě čtení ji přeskočí.
 * @param builds - Kandidát a případná původní verze s referencemi z odděleného sestavení.
 * @returns Cesta k ověřené kopii.
 * @throws Pokud žádná kopie neodpovídá.
 */
export async function selectBuild(builds: readonly Build[]): Promise<string> {
  for (const { folder, reference } of builds) {
    try {
      if ((await inventory(folder)) === reference) return folder;
    } catch {
      // Nečitelný nebo neúplný adresář není možné použít.
    }
  }
  throw new Error("No verified installation");
}

/**
 * Ověří a zkusí spustit nejvýše dvě různé instalace v daném pořadí.
 * @param builds - Nová verze a případná předchozí kopie.
 * @param start - Vrátí připravené okno, při chybě nejdřív ukončí vlastní proces.
 * @returns První úspěšně spuštěná instalace.
 * @throws AggregateError po vyčerpání možností bez dalšího opakování.
 */
export async function startVerified<T>(
  builds: readonly Build[],
  start: (folder: string) => Promise<T>,
): Promise<T> {
  const failures: unknown[] = [];
  for (const build of builds.slice(0, 2)) {
    if (failures.length && build.folder === builds[0]?.folder) break;
    try {
      return await start(await selectBuild([build]));
    } catch (error) {
      if (error instanceof UnconfirmedExit) throw error;
      failures.push(error);
    }
  }
  throw new AggregateError(failures, "No installation started");
}
