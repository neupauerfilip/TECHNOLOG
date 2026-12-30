import { parentPort, workerData } from "node:worker_threads";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const options = {
  linearUnit: "millimeter",
  linearDeflectionType: "absolute_value",
  linearDeflection: 0.02,
  angularDeflection: 0.15,
};
type Reader = (bytes: Uint8Array, settings: typeof options) => unknown;
type MeshEngine = Record<"ReadStepFile" | "ReadIgesFile", Reader>;

// Stejné binární soubory jako ve webu 0.61. Ovladač Emscripten běží mimo renderer.
const require = createRequire(import.meta.url);
const init: (opts: {
  wasmBinary: Uint8Array;
}) => Promise<MeshEngine> = require("../../../vendor/occt-import-js.js");
const code = readFileSync(
  new URL("../../../vendor/bytes.js", import.meta.url),
  "utf8",
);
const encoded = code.match(/^window\.cadBytes='([a-zA-Z0-9+/=]+)'/);
if (!encoded?.[1]) throw new Error("BAD_MESH_ENGINE");
const engine = await init({ wasmBinary: Buffer.from(encoded[1], "base64") });
const data: unknown = workerData;
if (
  typeof data !== "object" ||
  data === null ||
  !("bytes" in data) ||
  !(data.bytes instanceof Uint8Array) ||
  !("iges" in data) ||
  typeof data.iges !== "boolean"
)
  throw new Error("BAD_INPUT");
const read = data.iges ? engine.ReadIgesFile : engine.ReadStepFile;
parentPort?.postMessage(read(data.bytes, options));
