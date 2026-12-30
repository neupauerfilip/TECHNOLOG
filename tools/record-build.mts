import { writeFileSync } from "node:fs";
import { inventory } from "./integrity.mts";
// Reference z čistého sestavení zůstává mimo instalátor i obě instalace.
const version = process.argv[2];
if (version !== "0.0.1" && version !== "0.0.2")
  throw new Error("Missing test version");
writeFileSync(
  "dist/reference-" + version + ".json",
  await inventory("dist/windows"),
  { flag: "wx" },
);
