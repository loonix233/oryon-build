import {
  DEFAULT_RISK,
  SCHEMA_VERSION,
  type Strategy,
} from "@/lib/strategy/schema";

/**
 * Estrategias de ejemplo. Se usan como punto de partida en el laboratorio y
 * como casos de prueba del motor.
 */

export const emaCrossStrategy: Strategy = {
  schemaVersion: SCHEMA_VERSION,
  name: "Cruce EMA 20/50",
  description:
    "Entra en largo cuando la EMA rápida cruza por encima de la lenta, y en corto cuando cruza por debajo.",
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
    ...DEFAULT_RISK,
    positionSizePct: 100,
    stopLossPct: 2,
    takeProfitPct: 4,
    maxBarsInTrade: null,
    stopLossMode: "atr",
    stopLossAtrMultiple: 2.5,
    takeProfitMode: "atr",
    takeProfitAtrMultiple: 4,
    trailingMode: "atr",
    trailingAtrMultiple: 1.5,
    breakevenEnabled: true,
    breakevenTriggerPct: 1,
  },
  costs: { spreadPct: 0.01, commissionPct: 0.02, slippagePct: 0.01 },
};

export const rsiMeanReversionStrategy: Strategy = {
  schemaVersion: SCHEMA_VERSION,
  name: "RSI 14 · reversión a la media",
  description:
    "Compra cuando el RSI sale de sobreventa y vende cuando sale de sobrecompra. Cierra la posición al volver a la zona neutra.",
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
    ...DEFAULT_RISK,
    positionSizePct: 100,
    stopLossPct: 1.5,
    takeProfitPct: 3,
    maxBarsInTrade: 72,
    stopLossMode: "swing",
    stopLossLookback: 12,
    takeProfitMode: "percent",
    trailingMode: "percent",
    trailingPct: 1.2,
    breakevenEnabled: true,
    breakevenTriggerPct: 1,
  },
  costs: { spreadPct: 0.008, commissionPct: 0.01, slippagePct: 0.005 },
};

export const engulfingTrendStrategy: Strategy = {
  schemaVersion: SCHEMA_VERSION,
  name: "Envolvente con tendencia",
  description:
    "Entra cuando una vela envolvente aparece a favor de la tendencia de la EMA 50. Stop y objetivo fijos con ratio 1:2.",
  market: "forex",
  symbol: "EURUSD",
  timeframe: "1h",
  direction: "both",
  reverseOnOpposite: true,
  indicators: [{ id: "ema_50", kind: "ema", period: 50, source: "close" }],
  entry: {
    long: {
      mode: "all",
      conditions: [
        {
          left: { type: "pattern", pattern: "bullishEngulfing", bars: 20 },
          op: "gt",
          right: { type: "constant", value: 0 },
        },
        {
          left: { type: "price", field: "close" },
          op: "gt",
          right: { type: "indicator", indicatorId: "ema_50" },
        },
      ],
    },
    short: {
      mode: "all",
      conditions: [
        {
          left: { type: "pattern", pattern: "bearishEngulfing", bars: 20 },
          op: "gt",
          right: { type: "constant", value: 0 },
        },
        {
          left: { type: "price", field: "close" },
          op: "lt",
          right: { type: "indicator", indicatorId: "ema_50" },
        },
      ],
    },
  },
  exit: { long: null, short: null },
  risk: {
    ...DEFAULT_RISK,
    positionSizePct: 100,
    stopLossPct: 1.5,
    takeProfitPct: 3,
    maxBarsInTrade: 48,
    stopLossMode: "swing",
    stopLossLookback: 8,
    takeProfitMode: "atr",
    takeProfitAtrMultiple: 3,
    trailingMode: "atr",
    trailingAtrMultiple: 1.2,
    breakevenEnabled: true,
    breakevenTriggerPct: 0.8,
  },
  costs: { spreadPct: 0.008, commissionPct: 0.01, slippagePct: 0.005 },
};

export const breakoutStrategy: Strategy = {
  schemaVersion: SCHEMA_VERSION,
  name: "Ruptura de 20 velas",
  description:
    "Compra cuando el cierre supera el máximo de las 20 velas anteriores y vende cuando pierde el mínimo. Stop ajustado y objetivo 1:2.",
  market: "forex",
  symbol: "EURUSD",
  timeframe: "1h",
  direction: "both",
  reverseOnOpposite: true,
  indicators: [],
  entry: {
    long: {
      mode: "all",
      conditions: [
        {
          left: { type: "pattern", pattern: "breakoutHigh", bars: 20 },
          op: "gt",
          right: { type: "constant", value: 0 },
        },
      ],
    },
    short: {
      mode: "all",
      conditions: [
        {
          left: { type: "pattern", pattern: "breakoutLow", bars: 20 },
          op: "gt",
          right: { type: "constant", value: 0 },
        },
      ],
    },
  },
  exit: { long: null, short: null },
  risk: {
    ...DEFAULT_RISK,
    positionSizePct: 100,
    stopLossPct: 1.2,
    takeProfitPct: 2.4,
    maxBarsInTrade: 72,
    stopLossMode: "atr",
    stopLossAtrMultiple: 2,
    takeProfitMode: "atr",
    takeProfitAtrMultiple: 4,
    trailingMode: "atr",
    trailingAtrMultiple: 2,
    breakevenEnabled: true,
    breakevenTriggerPct: 1,
  },
  costs: { spreadPct: 0.008, commissionPct: 0.01, slippagePct: 0.005 },
};

export const strategyPresets: Strategy[] = [
  emaCrossStrategy,
  rsiMeanReversionStrategy,
  engulfingTrendStrategy,
  breakoutStrategy,
];

export function cloneStrategy(strategy: Strategy): Strategy {
  return JSON.parse(JSON.stringify(strategy)) as Strategy;
}
