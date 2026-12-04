/**
 * Precio de cierre por porcentaje de ganancia sobre la entrada.
 *
 * No depende del stop: 1,2 significa que la posición cierra cuando el precio
 * se mueve un 1,2 % a favor, aunque el stop esté al 1 %, al 2 % o sea ATR.
 */
export function profitTargetPrice(
  entry: number,
  side: "long" | "short",
  percent: number,
  digits = 5,
): number {
  if (!Number.isFinite(entry) || entry <= 0) return 0;
  if (!Number.isFinite(percent) || percent <= 0) return entry;
  const factor = percent / 100;
  const raw =
    side === "long" ? entry * (1 + factor) : entry * (1 - factor);
  const scale = 10 ** Math.max(0, Math.min(8, digits));
  return Math.round(raw * scale) / scale;
}
