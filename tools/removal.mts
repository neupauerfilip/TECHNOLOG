/**
 * Vygeneruje příkazy NSIS pouze pro konkrétní soubory sestavení.
 * @param files - Relativní názvy z inventáře, oddělovačem je lomítko.
 * @returns Odstranění souborů a poté jen prázdných adresářů.
 * @throws Při nepřípustné cestě nebo prázdném seznamu.
 */
export function removalScript(files: readonly string[]): string {
  if (!files.length) throw new Error("Missing file list");
  const dirs = new Set<string>();
  const commands = files.map((file) => {
    const parts = file.split("/");
    if (
      parts.some(
        (part) => !/^[A-Za-z0-9._+@ -]+$/.test(part) || /[. ]$/.test(part),
      )
    )
      throw new Error("Invalid installation path");
    const path = parts.join("\\");
    while (parts.length > 1) {
      parts.pop();
      dirs.add(parts.join("\\"));
    }
    return 'Delete "$INSTDIR\\app\\' + path + '"';
  });
  for (const dir of [...dirs].sort((a, b) => b.length - a.length))
    commands.push('RMDir "$INSTDIR\\app\\' + dir + '"');
  return commands.join("\r\n") + "\r\n";
}
