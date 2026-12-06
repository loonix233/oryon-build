/** Cómo se calcula el volumen de cada orden de un despliegue. */
export type DeploymentSizingMode = "equityPct" | "fixedAmount" | "fixedLots";

export const DEPLOYMENT_SIZING_MODES: readonly DeploymentSizingMode[] = [
  "equityPct",
  "fixedAmount",
  "fixedLots",
];

export function isDeploymentSizingMode(
  value: unknown,
): value is DeploymentSizingMode {
  return (
    typeof value === "string" &&
    (DEPLOYMENT_SIZING_MODES as readonly string[]).includes(value)
  );
}

export function normalizeSizingMode(
  value: unknown,
): DeploymentSizingMode {
  return isDeploymentSizingMode(value) ? value : "equityPct";
}

/** Límites coherentes con el motor; evita valores absurdos por API. */
export function clampSizingValue(
  mode: DeploymentSizingMode,
  value: number,
): number {
  if (!Number.isFinite(value) || value <= 0) {
    return mode === "equityPct" ? 1 : mode === "fixedAmount" ? 100 : 0.01;
  }

  if (mode === "equityPct") return Math.min(20, Math.max(0.1, value));
  if (mode === "fixedAmount") {
    return Math.min(1_000_000, Math.max(1, Math.round(value * 100) / 100));
  }
  return Math.min(1_000, Math.max(0.01, Math.round(value * 100) / 100));
}

export function clampMaxOpenPositions(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(50, Math.max(1, Math.trunc(value)));
}

export function clampCloseAtR(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.min(10, Math.max(0, Math.round(value * 100) / 100));
}

/** x del stop loss en dinero (0 = usar el stop de la estrategia). */
export function clampStopLossX(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.min(20, Math.max(0, Math.round(value * 100) / 100));
}

/**
 * Reparte el volumen total de una señal entre varias operaciones. Con lotes
 * fijos se usa el lote indicado en cada ticket; con porcentaje o importe se
 * divide para no multiplicar el riesgo, respetando el mínimo del bróker.
 */
export function perOrderVolume(
  totalVolume: number,
  count: number,
  mode: string,
  symbol: SizingSymbol,
): number {
  if (mode === "fixedLots") return totalVolume;
  const step =
    Number.isFinite(symbol.volume_step) && symbol.volume_step > 0
      ? symbol.volume_step
      : 0.01;
  const minimum =
    Number.isFinite(symbol.volume_min) && symbol.volume_min > 0
      ? symbol.volume_min
      : step;
  // Con una sola orden también se respeta el mínimo del bróker: si el cálculo
  // queda por debajo (importe pequeño o stop muy amplio), se usa el lote
  // mínimo en vez de devolver 0 y bloquear la entrada.
  const divisor = count > 0 ? count : 1;
  const lots = Math.floor(totalVolume / divisor / step + 1e-9) * step;
  return round(Math.max(minimum, lots), 8);
}

export function sizingLabel(
  mode: DeploymentSizingMode,
  value: number,
  currency = "EUR",
): string {
  if (mode === "fixedAmount") {
    return `${value.toLocaleString("es-ES", {
      maximumFractionDigits: 2,
    })} ${currency}`;
  }
  if (mode === "fixedLots") return `${value} lotes`;
  return `${value}% del equity`;
}

export interface DeploymentSizing {
  mode: string;
  riskPct: number;
  fixedAmount: number;
  fixedLots: number;
}

export interface SizingSymbol {
  contract_size: number;
  volume_step: number;
  volume_min: number;
  volume_max: number;
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/**
 * Convierte el modo de tamaño en lotes reales del bróker.
 *
 * `stopDistance` es la distancia hasta el stop en unidades de precio. Cuando
 * se indica, los modos de porcentaje e importe se interpretan como **riesgo**:
 * el dinero que se pierde si salta el stop, no el nocional. Sin ella se usa el
 * nocional (compatibilidad con llamadas antiguas).
 */
export function lotsForSizing(
  equity: number,
  price: number,
  symbol: SizingSymbol,
  sizing: DeploymentSizing,
  stopDistance?: number,
): number {
  if (!Number.isFinite(price) || price <= 0) return 0;
  if (!Number.isFinite(symbol.contract_size) || symbol.contract_size <= 0)
    return 0;

  let raw = 0;

  if (sizing.mode === "fixedLots") {
    if (!Number.isFinite(sizing.fixedLots) || sizing.fixedLots <= 0) return 0;
    raw = sizing.fixedLots;
  } else if (sizing.mode === "fixedAmount") {
    if (!Number.isFinite(sizing.fixedAmount) || sizing.fixedAmount <= 0) {
      return 0;
    }
    raw =
      Number.isFinite(stopDistance) && (stopDistance ?? 0) > 0
        ? sizing.fixedAmount / ((stopDistance as number) * symbol.contract_size)
        : sizing.fixedAmount / (price * symbol.contract_size);
  } else {
    if (!Number.isFinite(equity) || equity <= 0) return 0;
    if (!Number.isFinite(sizing.riskPct) || sizing.riskPct <= 0) return 0;
    const money = (equity * sizing.riskPct) / 100;
    raw =
      Number.isFinite(stopDistance) && (stopDistance ?? 0) > 0
        ? money / ((stopDistance as number) * symbol.contract_size)
        : money / (price * symbol.contract_size);
  }

  const step =
    Number.isFinite(symbol.volume_step) && symbol.volume_step > 0
      ? symbol.volume_step
      : 0.01;
  const minimum =
    Number.isFinite(symbol.volume_min) && symbol.volume_min > 0
      ? symbol.volume_min
      : step;
  const maximum =
    Number.isFinite(symbol.volume_max) && symbol.volume_max > 0
      ? symbol.volume_max
      : raw;
  const lots = Math.floor(raw / step + 1e-9) * step;
  if (!Number.isFinite(lots) || lots < minimum) return 0;
  return round(Math.min(lots, maximum), 8);
}
