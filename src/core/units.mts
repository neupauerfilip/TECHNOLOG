declare const unit: unique symbol;
/** Interní délka, plocha nebo objem v metrických jednotkách. */
export type Quantity<U extends "mm" | "mm2" | "mm3"> = number & {
  readonly [unit]: U;
};

/**
 * Ověří číslo a přiřadí mu typ jednotky bez zaokrouhlení nebo změny měřítka.
 * @param value - Hodnota v požadované jednotce.
 * @param dimension - Značka jednotky, délka dovoluje i zápornou souřadnici.
 * @returns Konečná hodnota, u plochy a objemu nezáporná.
 * @throws RangeError pro neplatnou velikost.
 */
export function quantity<U extends "mm" | "mm2" | "mm3">(
  value: unknown,
  dimension: U,
): Quantity<U> {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    (dimension !== "mm" && value < 0)
  )
    throw new RangeError("INVALID_QUANTITY");
  return value as Quantity<U>;
}
