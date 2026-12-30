export const cs = {
  previousVersion: "Předchozí verze",
  preview: "Náhled protokolu STEP",
  outputLanguage: "Jazyk protokolu",
  oneUniformSolid:
    "Jedno uzavřené těleso s rovnoměrnou hustotou. Souřadnice v soustavě souboru STEP.",
  help: "O měření STEP",
  intro:
    "Vyberte rovinnou plochu pro stříhání. Měření používá celé původní těleso v souřadnicích STEP. U sestavy nejprve exportujte jeden uzavřený díl.",
  example:
    "Krychle o hraně 10 mm má povrch 6 × 10² = 600 mm² a objem 10³ = 1 000 mm³. Těžiště leží uprostřed. Působiště střižných sil najdete zvlášť ve Výpočtech.",
  details: "Podrobný postup",
  method: "OCCT BRepGProp · occt-wasm 5.31.0",
  explanation:
    "Povrch je součet ploch všech stěn včetně otvorů. Objem zahrnuje jen materiál. Pro stejnou hustotu platí X = ∫ x dV / V, obdobně Y a Z. Výpočet vychází z hraniční reprezentace tělesa.",
  offline: "Místní verze pro Windows",
  measure: "Změřit těleso STEP",
  cancel: "Zrušit měření",
  failure:
    "Těleso se nepodařilo změřit. Zkontrolujte, že STEP obsahuje jedno uzavřené těleso.",
  limit: "Pro měření tělesa lze použít STEP do 32 MiB.",
  area: "Povrch",
  volume: "Objem",
  center: "Těžiště tělesa při stejné hustotě",
};
export const en: Record<keyof typeof cs, string> = {
  previousVersion: "Previous version",
  preview: "STEP report preview",
  outputLanguage: "Report language",
  oneUniformSolid:
    "One closed solid with uniform density. Coordinates in the STEP file frame.",
  help: "About STEP measurement",
  intro:
    "Select a planar face for blanking. Measurement uses the entire original solid in STEP coordinates. For an assembly, export a single closed part first.",
  example:
    "A 10 mm cube has surface area 6 × 10² = 600 mm² and volume 10³ = 1,000 mm³. Its centroid is at the centre. The centre of cutting forces is calculated separately.",
  details: "Detailed method",
  method: "OCCT BRepGProp · occt-wasm 5.31.0",
  explanation:
    "Surface area includes all faces including bore walls. Volume includes only material. For uniform density X = ∫ x dV / V, similarly for Y and Z. Calculation uses the boundary representation of the solid.",
  offline: "Local Windows version",
  measure: "Measure STEP solid",
  cancel: "Cancel measurement",
  failure:
    "Could not measure the solid. Check that the STEP file contains a single closed solid.",
  limit: "STEP measurement supports files up to 32 MiB.",
  area: "Surface area",
  volume: "Volume",
  center: "Centroid for uniform density",
};
