import type { Prisma } from "@prisma/client";

/**
 * Puente entre los importes `Decimal` de Prisma y los números que usa el
 * dominio (cálculos, gráficos y JSON).
 *
 * La base guarda el valor exacto; la conversión a `number` se hace solo en el
 * borde de lectura, donde el valor ya no vuelve a persistirse sin redondear.
 */
export type DecimalInput =
  | Prisma.Decimal
  | { toNumber(): number }
  | number
  | string
  | null
  | undefined;

export function toNumber(value: DecimalInput): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  const parsed = value.toNumber();
  return Number.isFinite(parsed) ? parsed : 0;
}

export function toNumberOrNull(value: DecimalInput): number | null {
  if (value === null || value === undefined) return null;
  return toNumber(value);
}

/** Redondeo monetario para mostrar o comparar sin arrastrar ruido binario. */
export function roundMoney(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}
