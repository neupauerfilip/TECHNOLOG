export const cs = {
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
