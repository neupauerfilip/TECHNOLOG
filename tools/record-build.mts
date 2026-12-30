import { removalScript } from "./removal.mts";
import { writeFileSync } from "node:fs";
import { inventory } from "./integrity.mts";
// Reference z čistého sestavení zůstává mimo instalátor i obě instalace.
const version = process.argv[2];
if (version !== "0.0.1" && version !== "0.0.2")
  throw new Error("Missing test version");
const manifest = await inventory("dist/windows");
writeFileSync("dist/reference-" + version + ".json", manifest, { flag: "wx" });
if (version === "0.0.2") {
  const files = JSON.parse(manifest) as [string, string][];
  writeFileSync(
    "dist/remove-files.nsh",
    removalScript(files.map(([path]) => path)),
    { flag: "wx" },
  );
}
