import { OcctKernel } from "occt-wasm";
import { quantity } from "../core/units.mts";
import { request, type Reply } from "./protocol.mts";

/**
 * Změří jedno validní těleso STEP bez využití zobrazovací sítě.
 * @param message - Zpráva verze 1 s obsahem STEP Part 21.
 * @returns Povrch [mm²], objem [mm³] a objemové těžiště [mm] v souřadnicích modelu.
 * @throws Při neplatném importu, více tělesech, degeneraci nebo chybě OCCT.
 * @remarks occt-wasm 5.31.0, BRepGProp. Těžiště odpovídá homogennímu tělesu.
 */
export async function measureStep(message: unknown): Promise<Reply> {
  const { version, id, revision, step } = request(message);
  const kernel = await OcctKernel.init();
  try {
    const model = kernel.importStep(new Uint8Array(step).buffer);
    // STEP může vrátit obal compound i kolem jediného tělesa.
    if (!kernel.isValid(model) || kernel.subShapeCount(model, "solid") !== 1)
      throw new Error("NOT_SINGLE_SOLID");
    const shape = kernel.getSubShapes(model, "solid")[0];
    if (shape === undefined || !kernel.isValid(shape))
      throw new Error("NOT_SINGLE_SOLID");
    for (const kind of ["face", "edge", "vertex"] as const) {
      if (
        kernel.subShapeCount(model, kind) !== kernel.subShapeCount(shape, kind)
      )
        throw new Error("EXTRA_GEOMETRY");
    }
    const area = quantity(kernel.getSurfaceArea(shape), "mm2");
    const volume = quantity(kernel.getVolume(shape), "mm3");
    if (!area || !volume) throw new Error("EMPTY_SOLID");
    const { x, y, z } = kernel.getCenterOfMass(shape);
    return {
      version,
      id,
      revision,
      units: "mm",
      result: {
        area,
        volume,
        center: {
          x: quantity(x, "mm"),
          y: quantity(y, "mm"),
          z: quantity(z, "mm"),
        },
      },
    };
  } finally {
    kernel[Symbol.dispose]();
  }
}
