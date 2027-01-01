import type { DatabaseSync } from "node:sqlite";
import { validateMaterial, type MaterialCard } from "../core/material.mts";
import { readReference } from "./library.mts";

/**
 * Dohledá přesné revize z karty. Nenačítá náhradní vydání a nezakládá knihovnu.
 * @param db - Připojení ke společné knihovně.
 * @param card - Karta k ověření, bez zápisu do profilu.
 * @returns Pro každý řádek rozliší chybějící odkaz, nedostupnou revizi a nalezený zdroj.
 */
export function materialSources(db: DatabaseSync, card: MaterialCard) {
  validateMaterial(card);
  return card.records.map(({ source }) => {
    if (!source) return { status: "unreferenced" } as const;
    const entry = readReference(db, source.id, source.revision);
    return entry
      ? ({ status: "found", entry } as const)
      : ({ status: "missing" } as const);
  });
}
