/**
 * Precio de cierre por multiplicador del dinero arriesgado.
 *
 * Si el stop está a 1 € de riesgo y el multiplicador es 1,2, el objetivo se
 * coloca a 1,2 € de ganancia. Es el antiguo R, pero expresado en dinero.
 */
export function riskTargetPrice(
  entry: number,
  stop: number,
  side: "long" | "short",
  multiplier: number,
  digits = 5,
): number {
  if (!Number.isFinite(entry) || entry <= 0) return 0;
  if (!Number.isFinite(stop) || stop <= 0) return 0;
  if (!Number.isFinite(multiplier) || multiplier <= 0) return 0;
  const risk = Math.abs(entry - stop);
  if (risk <= 0) return 0;
  const raw =
    side === "long"
      ? entry + risk * multiplier
      : entry - risk * multiplier;
  const scale = 10 ** Math.max(0, Math.min(8, digits));
  return Math.round(raw * scale) / scale;
}

/**
 * Precio de cierre por porcentaje de ganancia sobre la entrada.
 * Se conserva para la vista previa cuando el stop es porcentual.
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
