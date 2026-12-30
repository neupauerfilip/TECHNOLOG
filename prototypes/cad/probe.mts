import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import DxfParser from "dxf-parser";
import { OcctKernel, type ShapeHandle } from "occt-wasm";

const root = new URL("../../", import.meta.url);
const input = readFileSync(new URL("fixtures/paka.dxf", root), "utf8");
const legacy = ["geometry.js", "cad.js", "exports.js"]
  .map((file) => readFileSync(new URL(file, root), "utf8"))
  .join("\n");
// Pouze vlastní kód a pevná testovací data, žádné uživatelské skripty.
const output: unknown = runInNewContext(
  legacy + "\n;geometryDXF(readDXF(input))",
  { input },
  { timeout: 5000 },
);
assert(typeof output === "string");
const parser = new DxfParser();
const before = parser.parseSync(input),
  after = parser.parseSync(output);
assert(before && after);
assert.equal(before.header.$INSUNITS, 4);
assert.equal(after.header.$INSUNITS, 4);
assert.deepEqual(
  before.entities.map((e) => e.type),
  ["LWPOLYLINE", "CIRCLE", "CIRCLE", "CIRCLE", "LINE", "LINE", "ARC", "ARC"],
);
const [poly, ...features] = before.entities;
assert(poly && "vertices" in poly && Array.isArray(poly.vertices));
assert.equal(poly.vertices.length, 12);
// Import 0.61 začíná posledním vrcholem. Porovnej všechny hrany v cyklickém pořadí.
assert.deepEqual(after.entities[0], {
  ...poly,
  vertices: [poly.vertices.at(-1), ...poly.vertices.slice(0, -1)],
});
assert.deepEqual(after.entities.slice(1), features);
console.log("DXF OK");

const start = performance.now();
const k = await OcctKernel.init();
const ready = performance.now();

/**
 * Kontroluje konečný výsledek proti nezávislé analytické hodnotě.
 * @param actual - Výsledek jádra v mm, mm² nebo mm³.
 * @param expected - Referenční hodnota ve stejné jednotce.
 * @returns Po shodě pokračuje test.
 * @throws Při nečíselném výsledku nebo překročení meze.
 * @remarks Absolutní mez 1e-6 v příslušné jednotce platí jen pro zdejší testovací těleso.
 */
function near(actual: number, expected: number): void {
  assert(Math.abs(actual - expected) <= 1e-6, `${actual} ≠ ${expected}`);
}

const hole = Math.PI * 5 ** 2,
  net = 60 * 40 - hole;
const x = (60 * 40 * 30 - hole * 20) / net,
  y = (60 * 40 * 20 - hole * 15) / net;
/**
 * Ověří desku 60 × 40 × 5 mm s průchozím otvorem R5 na (20, 15) mm.
 * @param part - Živý odkaz na těleso v jádře OCCT.
 * @param moved - Po otočení o π/2 kolem Z a posunu o (70, 4, 2) mm.
 * @returns Po shodě pokračuje test.
 * @throws Při neplatné topologii či odchylce vlastností.
 * @remarks Objem je čistá plocha krát výška. Povrch přičítá válcovou stěnu. Těžiště vychází z rozdílu statických momentů při konstantní hustotě.
 */
function verify(part: ShapeHandle, moved: boolean): void {
  assert(k.isValid(part));
  near(k.getVolume(part), net * 5);
  near(k.getSurfaceArea(part), 2 * net + (200 + 10 * Math.PI) * 5);
  const c = k.getCenterOfMass(part);
  near(c.x, moved ? 70 - y : x);
  near(c.y, moved ? 4 + x : y);
  near(c.z, moved ? 4.5 : 2.5);
}
type Selection = {
  kind: "face" | "edge";
  radius: number;
  center: { x: number; y: number; z: number };
  measure: number;
};

/**
 * Najde válcovou stěnu nebo kruhovou hranu podle uložených vlastností.
 * @param part - Těleso v aktuální relaci.
 * @param key - Druh, poloměr a těžiště v mm, plocha v mm² či délka v mm.
 * @returns Jediný odpovídající prvek. Při zániku či nejednoznačnosti vrací null.
 * @throws Chybu jádra při neplatném odkazu na těleso.
 * @remarks Jen úplný válcový otvor na zkušební desce. Hranice 1e-6 v příslušné jednotce je numerická podmínka experimentu. Pořadí záměrně obracíme.
 */
function findFeature(part: ShapeHandle, key: Selection): ShapeHandle | null {
  const matches: ShapeHandle[] = [];
  for (const h of k.getSubShapes(part, key.kind).reverse()) {
    const face = key.kind === "face";
    const data = face ? k.surfaceData(h) : k.curveData(h);
    if (data.kind !== (face ? "cylinder" : "circle") || !("radius" in data))
      continue;
    const center = face
      ? k.getSurfaceCenterOfMass(h)
      : k.getLinearCenterOfMass(h);
    const measure = face ? k.getSurfaceArea(h) : k.curveLength(h);
    if (
      Math.abs(data.radius - key.radius) <= 1e-6 &&
      Math.abs(measure - key.measure) <= 1e-6 &&
      Math.hypot(
        center.x - key.center.x,
        center.y - key.center.y,
        center.z - key.center.z,
      ) <= 1e-6
    )
      matches.push(h);
  }
  return matches.length === 1 ? (matches[0] ?? null) : null;
}

try {
  const blank = k.makeBox(60, 40, 5);
  const drill = k.translate(k.makeCylinder(5, 7), 20, 15, -1);
  const part = k.cut(blank, drill);
  verify(part, false);
  const step = k.exportStep(part);
  assert(step.startsWith("ISO-10303-21;"));
  const restored = k.importStep(step);
  verify(restored, false);
  const moved = k.translate(
    k.rotate(
      restored,
      { point: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 0, z: 1 } },
      Math.PI / 2,
    ),
    70,
    4,
    2,
  );
  verify(moved, true);
  const extension = k.translate(k.makeBox(20, 40, 5), 50, 0, 0);
  const wider = k.fuse(restored, extension);
  assert(k.isValid(wider));
  near(k.getVolume(wider), (70 * 40 - hole) * 5);
  const two = k.cut(wider, k.translate(drill, 25, 0, 0));
  near(k.getVolume(two), (70 * 40 - 2 * hole) * 5);
  const keys: Selection[] = [
    {
      kind: "face",
      radius: 5,
      center: { x: 20, y: 15, z: 2.5 },
      measure: 2 * Math.PI * 5 * 5,
    },
    {
      kind: "edge",
      radius: 5,
      center: { x: 20, y: 15, z: 5 },
      measure: 2 * Math.PI * 5,
    },
  ];
  for (const key of keys) {
    for (const shape of [part, restored, wider, two])
      assert.notEqual(findFeature(shape, key), null);
    assert.equal(findFeature(blank, key), null);
    assert.equal(findFeature(moved, key), null);
    const c = key.center;
    assert.notEqual(
      findFeature(moved, {
        ...key,
        center: { x: 70 - c.y, y: 4 + c.x, z: 2 + c.z },
      }),
      null,
    );
  }
  console.log("FEATURES OK");
  const mesh = k.tessellate(moved);
  assert(mesh.triangleCount > 0);
  verify(moved, true);
  console.log(
    "STEP OK",
    JSON.stringify({
      platform: process.platform,
      initMs: ready - start,
      operationsMs: performance.now() - ready,
      stepBytes: Buffer.byteLength(step),
      triangles: mesh.triangleCount,
      peakKiB: process.resourceUsage().maxRSS,
    }),
  );
} finally {
  k[Symbol.dispose]();
}
