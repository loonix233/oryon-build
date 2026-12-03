import type { IndicatorSpec, Strategy } from "@/lib/strategy/schema";

/**
 * Perfil de frecuencia de entrada del modo Fácil.
 *
 * `max` está calibrado con datos reales de XAUUSD 5m: RSI de 24 velas
 * cruzando 47/53 con filtro de EMA 200, objetivo y stop del 1 % y salida
 * máxima a 24 velas. En la muestra dio ~2,6 operaciones al día con 61 % de
 * acierto y beneficio positivo. No es una promesa: el backtest de cada activo
 * manda y el usuario lo ve antes de desplegar.
 */
export type EasyFrequency = "max" | "balanced";

const FREQUENT = {
  rsiPeriod: 24,
  longCross: 47,
  shortCross: 53,
  stopPct: 1,
  targetPct: 1,
  maxBars: 24,
  exitHigh: 75,
  exitLow: 25,
} as const;

export function applyEasyFrequency(
  strategy: Strategy,
  frequency: EasyFrequency,
): Strategy {
  if (frequency !== "max") return strategy;

  // Filtro de tendencia fijo: EMA 200, que es la combinación validada.
  const trend: IndicatorSpec = {
    id: "ema_200",
    kind: "ema",
    period: 200,
    source: "close",
  };

  const emaId = trend.id;
  const rsiId = "rsi_entry";

  return {
    ...strategy,
    direction: "both",
    reverseOnOpposite: true,
    indicators: [
      { ...trend, id: emaId },
      {
        id: rsiId,
        kind: "rsi",
        period: FREQUENT.rsiPeriod,
        source: "close",
      },
    ],
    entry: {
      long: {
        mode: "all",
        conditions: [
          {
            left: { type: "price", field: "close" },
            op: "gt",
            right: { type: "indicator", indicatorId: emaId },
          },
          {
            left: { type: "indicator", indicatorId: rsiId },
            op: "crossAbove",
            right: { type: "constant", value: FREQUENT.longCross },
          },
        ],
      },
      short: {
        mode: "all",
        conditions: [
          {
            left: { type: "price", field: "close" },
            op: "lt",
            right: { type: "indicator", indicatorId: emaId },
          },
          {
            left: { type: "indicator", indicatorId: rsiId },
            op: "crossBelow",
            right: { type: "constant", value: FREQUENT.shortCross },
          },
        ],
      },
    },
    exit: {
      long: {
        mode: "any",
        conditions: [
          {
            left: { type: "indicator", indicatorId: rsiId },
            op: "gte",
            right: { type: "constant", value: FREQUENT.exitHigh },
          },
        ],
      },
      short: {
        mode: "any",
        conditions: [
          {
            left: { type: "indicator", indicatorId: rsiId },
            op: "lte",
            right: { type: "constant", value: FREQUENT.exitLow },
          },
        ],
      },
    },
    risk: {
      ...strategy.risk,
      stopLossMode: "percent",
      stopLossPct: FREQUENT.stopPct,
      takeProfitMode: "percent",
      takeProfitPct: FREQUENT.targetPct,
      maxBarsInTrade: FREQUENT.maxBars,
      trailingMode: "none",
      breakevenEnabled: false,
    },
  };
}
