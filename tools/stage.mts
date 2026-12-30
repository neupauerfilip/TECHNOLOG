import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { join, dirname } from "node:path";
import { createHash } from "node:crypto";
import { strict as assert } from "node:assert";
const base = "dist/windows";
const app = join(base, "resources", "app");
assert(!existsSync(base), "Use a clean build directory");
if (process.platform === "win32") {
  cpSync("node_modules/electron/dist", base, {
    recursive: true,
    filter: (path) => !path.endsWith("default_app.asar"),
  });
  renameSync(join(base, "electron.exe"), join(base, "TECHNOLOG.exe"));
  for (const name of ["TECHNOLOG.exe", "LICENSE", "LICENSES.chromium.html"])
    assert(existsSync(join(base, name)), name);
}
mkdirSync(app, { recursive: true });
/**
 * Do čistého balíčku přijme jen soubor z kontrolovaného seznamu.
 * @param path - Relativní cesta v kořeni aplikace.
 */
function include(path: string) {
  assert(
    /^[a-zA-Z0-9._/-]+$/.test(path) &&
      !path.includes("..") &&
      !path.startsWith("/"),
    path,
  );
  const target = join(app, path);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(path, target);
}
include("offline-assets.js");
const inventory = readFileSync("offline-assets.js", "utf8");
for (const entry of inventory.matchAll(
  /^  "([^"?]+)(?:\?[^"]*)?": "sha256-([^"]+)"/gm,
)) {
  const file = entry[1]!;
  assert(/\.(js|css|html|png|webmanifest)$/.test(file), file);
  include(file);
  assert.equal(
    createHash("sha256")
      .update(readFileSync(join(app, file)))
      .digest("base64"),
    entry[2],
    file,
  );
}
assert(existsSync(join(app, "index.html")));
for (const file of [
  "LICENSE-clipper.txt",
  "license.fflate.txt",
  "license.occt-import-js.txt",
  "license.occt.txt",
])
  include("vendor/" + file);
for (const file of [
  "LICENSE-APACHE",
  "LICENSE-MIT",
  "LICENSE_LGPL_21.txt",
  "LICENSE_RAPIDJSON.txt",
  "OCCT_LGPL_EXCEPTION.txt",
  "SOURCE.txt",
  "package.json",
])
  include("node_modules/occt-wasm/" + file);
cpSync(
  "node_modules/occt-wasm/dist",
  join(app, "node_modules/occt-wasm/dist"),
  { recursive: true },
);
for (const file of [
  "core/units",
  "geometry/protocol",
  "geometry/step",
  "exports/measurement",
  "i18n/desktop",
  "desktop/geometry-process",
  "desktop/main",
  "desktop/mesh-reader",
  "desktop/mesh",
  "desktop/view",
  "desktop/window",
  "desktop/worker",
])
  include("dist/src/" + file + ".mjs");
include("dist/src/desktop/preload.cjs");
writeFileSync(
  join(app, "package.json"),
  JSON.stringify({
    name: "technolog-test",
    version: "0.0.1",
    main: "dist/src/desktop/main.mjs",
    private: true,
  }),
);
writeFileSync(
  join(base, "NOTICE.txt"),
  [
    "TECHNOLOG · Windows integration test only",
    "Electron MIT and Chromium notices: LICENSE, LICENSES.chromium.html",
    "occt-wasm 5.31.0, Open CASCADE Technology, RapidJSON: resources/app/node_modules/occt-wasm (licenses, exception and SOURCE.txt)",
    "occt-import-js, Open CASCADE Technology, fflate, Clipper: resources/app/vendor",
  ].join("\r\n"),
);
console.log("STAGE OK", app);
