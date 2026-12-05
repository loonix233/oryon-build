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
 * Precio de cierre por beneficio en dinero.
 *
 * Si el importe base es 100 € y el multiplicador 1,2, el objetivo es ganar
 * 20 € (100 → 120). Con 1,5, ganar 50 € (100 → 150). Se calcula por operación,
 * usando su volumen real.
 */
export function moneyTargetPrice(
  entry: number,
  side: "long" | "short",
  profit: number,
  volume: number,
  contractSize: number,
  digits = 2,
): number {
  if (!Number.isFinite(entry) || entry <= 0) return 0;
  if (!Number.isFinite(profit) || profit <= 0) return 0;
  if (!Number.isFinite(volume) || volume <= 0) return 0;
  if (!Number.isFinite(contractSize) || contractSize <= 0) return 0;
  const distance = profit / (volume * contractSize);
  const raw = side === "long" ? entry + distance : entry - distance;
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
