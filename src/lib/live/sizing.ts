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
  return Math.min(20, Math.max(1, Math.trunc(value)));
}

export function clampCloseAtR(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.min(10, Math.max(0, Math.round(value * 100) / 100));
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
