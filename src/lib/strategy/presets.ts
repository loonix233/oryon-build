import { SCHEMA_VERSION, type Strategy } from "@/lib/strategy/schema";

/**
 * Estrategias de ejemplo. Se usan como punto de partida en el laboratorio y
 * como casos de prueba del motor.
 */

export const emaCrossStrategy: Strategy = {
  schemaVersion: SCHEMA_VERSION,
  name: "Cruce EMA 20/50",
  description:
    "Entra en largo cuando la EMA rÃ¡pida cruza por encima de la lenta, y en corto cuando cruza por debajo.",
  market: "crypto",
  symbol: "BTCUSD",
  timeframe: "1h",
  direction: "both",
  reverseOnOpposite: true,
  indicators: [
    { id: "ema_fast", kind: "ema", period: 20, source: "close" },
    { id: "ema_slow", kind: "ema", period: 50, source: "close" },
  ],
  entry: {
    long: {
      mode: "all",
      conditions: [
        {
          left: { type: "indicator", indicatorId: "ema_fast" },
          op: "crossAbove",
          right: { type: "indicator", indicatorId: "ema_slow" },
        },
      ],
    },
    short: {
      mode: "all",
      conditions: [
        {
          left: { type: "indicator", indicatorId: "ema_fast" },
          op: "crossBelow",
          right: { type: "indicator", indicatorId: "ema_slow" },
        },
      ],
    },
  },
  exit: { long: null, short: null },
  risk: {
    positionSizePct: 100,
    stopLossPct: 2,
    takeProfitPct: 4,
    maxBarsInTrade: null,
  },
  costs: { spreadPct: 0.01, commissionPct: 0.02, slippagePct: 0.01 },
};

export const rsiMeanReversionStrategy: Strategy = {
  schemaVersion: SCHEMA_VERSION,
  name: "RSI 14 Â· reversiÃ³n a la media",
  description:
    "Compra cuando el RSI sale de sobreventa y vende cuando sale de sobrecompra. Cierra la posiciÃ³n al volver a la zona neutra.",
  market: "forex",
  symbol: "EURUSD",
  timeframe: "1h",
  direction: "both",
  reverseOnOpposite: true,
  indicators: [
    { id: "rsi_14", kind: "rsi", period: 14, source: "close" },
  ],
  entry: {
    long: {
      mode: "all",
      conditions: [
        {
          left: { type: "indicator", indicatorId: "rsi_14" },
          op: "crossAbove",
          right: { type: "constant", value: 30 },
        },
      ],
    },
    short: {
      mode: "all",
      conditions: [
        {
          left: { type: "indicator", indicatorId: "rsi_14" },
          op: "crossBelow",
          right: { type: "constant", value: 70 },
        },
      ],
    },
  },
  exit: {
    long: {
      mode: "all",
      conditions: [
        {
          left: { type: "indicator", indicatorId: "rsi_14" },
          op: "gt",
          right: { type: "constant", value: 50 },
        },
      ],
    },
    short: {
      mode: "all",
      conditions: [
        {
          left: { type: "indicator", indicatorId: "rsi_14" },
          op: "lt",
          right: { type: "constant", value: 50 },
        },
      ],
    },
  },
  risk: {
    positionSizePct: 100,
    stopLossPct: 1.5,
    takeProfitPct: 3,
    maxBarsInTrade: 72,
  },
  costs: { spreadPct: 0.008, commissionPct: 0.01, slippagePct: 0.005 },
};

export const strategyPresets: Strategy[] = [
  emaCrossStrategy,
  rsiMeanReversionStrategy,
];

export function cloneStrategy(strategy: Strategy): Strategy {
  return JSON.parse(JSON.stringify(strategy)) as Strategy;
}
