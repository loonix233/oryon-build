import type { Strategy } from "@/lib/strategy/schema";

/**
 * Tamaño de posición.
 *
 * `equityPct` conserva el comportamiento histórico: un porcentaje fijo del
 * equity. `riskPct` calcula el notional a partir de la distancia real al stop,
 * de modo que una estrategia con stops anchos no arriesgue lo mismo en dinero
 * que una con stops estrechos.
 */

export interface PositionSizeInput {
  equity: number;
  risk: Strategy["risk"];
  entry: number;
  stopPrice: number | null;
}

export interface PositionSizeResult {
  notional: number;
  mode: "equityPct" | "riskPct";
  /** Distancia al stop como fracción del precio de entrada. */
  stopDistance: number | null;
  /** Riesgo en dinero si hay stop. */
  riskAmount: number | null;
  /** El apalancamiento máximo limitó el tamaño. */
  capped: boolean;
  /** No había stop válido y se usó el tamaño por equity. */
  fellBackToEquity: boolean;
}

export function positionNotional(input: PositionSizeInput): PositionSizeResult {
  const { equity, risk, entry, stopPrice } = input;
  const safeEquity = Math.max(0, equity);
  const mode = risk.sizingMode === "riskPct" ? "riskPct" : "equityPct";

  if (mode === "riskPct" && entry > 0 && stopPrice !== null) {
    const stopDistance = Math.abs(entry - stopPrice) / entry;
    if (Number.isFinite(stopDistance) && stopDistance > 0) {
      const riskPct = risk.riskPerTradePct ?? 1;
      const maxLeverage = risk.maxLeverage ?? 1;
      const raw = (safeEquity * (riskPct / 100)) / stopDistance;
      const cap = safeEquity * maxLeverage;
      const notional = Math.max(0, Math.min(raw, cap));
      return {
        notional,
        mode,
        stopDistance,
        riskAmount: notional * stopDistance,
        capped: raw > cap,
        fellBackToEquity: false,
      };
    }
  }

  return {
    notional: safeEquity * ((risk.positionSizePct ?? 100) / 100),
    mode: "equityPct",
    stopDistance:
      entry > 0 && stopPrice !== null
        ? Math.abs(entry - stopPrice) / entry
        : null,
    riskAmount:
      entry > 0 && stopPrice !== null
        ? safeEquity *
          ((risk.positionSizePct ?? 100) / 100) *
          (Math.abs(entry - stopPrice) / entry)
        : null,
    capped: false,
    fellBackToEquity: mode === "riskPct",
  };
}
