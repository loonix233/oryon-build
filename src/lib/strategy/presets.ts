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
  model: "trendFollowing",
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
  model: "swing",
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
  model: "dayTrading",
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
  model: "trendFollowing",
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

export const rsiTrailingEurUsdStrategy: Strategy = {
  schemaVersion: SCHEMA_VERSION,
  name: "RSI 14 · EURUSD con trailing ATR",
  model: "swing",
  description:
    "Reversión a la media en EURUSD con stop arrastrado por ATR. Elegida en el Strategy Tester: +1,40 % y 0,63 % de drawdown en seis meses.",
  market: "forex",
  symbol: "EURUSD",
  timeframe: "1h",
  direction: "both",
  reverseOnOpposite: true,
  indicators: [{ id: "rsi_14", kind: "rsi", period: 14, source: "close" }],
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
  exit: { long: null, short: null },
  risk: {
    ...DEFAULT_RISK,
    positionSizePct: 100,
    stopLossPct: 1.5,
    takeProfitPct: 3,
    maxBarsInTrade: 96,
    stopLossMode: "atr",
    stopLossAtrMultiple: 2,
    takeProfitMode: "atr",
    takeProfitAtrMultiple: 4,
    trailingMode: "atr",
    trailingAtrMultiple: 1.5,
    breakevenEnabled: true,
    breakevenTriggerPct: 1,
  },
  costs: { spreadPct: 0.008, commissionPct: 0.01, slippagePct: 0.005 },
};

export const engulfingGoldStrategy: Strategy = {
  schemaVersion: SCHEMA_VERSION,
  name: "Envolvente · XAUUSD (oro)",
  model: "dayTrading",
  description:
    "Velas envolventes a favor de la EMA 50 en oro. Elegida en el Strategy Tester: +4,19 % en seis meses.",
  market: "forex",
  symbol: "XAUUSD",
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
    stopLossPct: 2,
    takeProfitPct: 4,
    maxBarsInTrade: 72,
    stopLossMode: "swing",
    stopLossLookback: 8,
    takeProfitMode: "atr",
    takeProfitAtrMultiple: 3,
    trailingMode: "atr",
    trailingAtrMultiple: 1.2,
    breakevenEnabled: true,
    breakevenTriggerPct: 0.8,
  },
  costs: { spreadPct: 0.02, commissionPct: 0.01, slippagePct: 0.01 },
};

export const engulfingEthStrategy: Strategy = {
  schemaVersion: SCHEMA_VERSION,
  name: "Envolvente · ETHUSD (cripto 24/7)",
  model: "dayTrading",
  description:
    "Velas envolventes a favor de la EMA 50 en Ethereum. Mercado cripto, opera 24/7.",
  market: "crypto",
  symbol: "ETHUSD",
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
    stopLossPct: 2.5,
    takeProfitPct: 5,
    maxBarsInTrade: 96,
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

export const rsiCrypto15mStrategy: Strategy = {
  schemaVersion: SCHEMA_VERSION,
  name: "RSI 14 · Cripto 15m (multi-mercado)",
  model: "dayTrading",
  description:
    "Reversión a la media en cripto en 15 minutos. Opera en varios mercados a la vez buscando oportunidades.",
  market: "crypto",
  symbol: "BTCUSD",
  timeframe: "15m",
  direction: "both",
  reverseOnOpposite: true,
  indicators: [{ id: "rsi_14", kind: "rsi", period: 14, source: "close" }],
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
    stopLossPct: 1.2,
    takeProfitPct: 2.4,
    maxBarsInTrade: 96,
    stopLossMode: "percent",
    takeProfitMode: "percent",
    trailingMode: "atr",
    trailingAtrMultiple: 1.2,
    breakevenEnabled: true,
    breakevenTriggerPct: 1,
  },
  costs: { spreadPct: 0.01, commissionPct: 0.02, slippagePct: 0.01 },
};

export const rsiLtcStrategy: Strategy = {
  schemaVersion: SCHEMA_VERSION,
  name: "RSI 14 · LTCUSD (cripto 24/7)",
  model: "scalping",
  description:
    "Reversión a la media en Litecoin 15 minutos. Opera 24/7.",
  market: "crypto",
  symbol: "LTCUSD",
  timeframe: "15m",
  direction: "both",
  reverseOnOpposite: true,
  indicators: [{ id: "rsi_14", kind: "rsi", period: 14, source: "close" }],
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
    maxBarsInTrade: 96,
    stopLossMode: "percent",
    takeProfitMode: "percent",
    trailingMode: "atr",
    trailingAtrMultiple: 1.5,
    breakevenEnabled: true,
    breakevenTriggerPct: 1,
  },
  costs: { spreadPct: 0.012, commissionPct: 0.02, slippagePct: 0.012 },
};

export const rsiCrypto5mStrategy: Strategy = {
  schemaVersion: SCHEMA_VERSION,
  name: "RSI 14 · Cripto 5m (más activo)",
  model: "scalping",
  description:
    "RSI en 5 minutos con umbrales relajados (40/60) para generar más operaciones en cripto 24/7.",
  market: "crypto",
  symbol: "BTCUSD",
  timeframe: "5m",
  direction: "both",
  reverseOnOpposite: true,
  indicators: [{ id: "rsi_14", kind: "rsi", period: 14, source: "close" }],
  entry: {
    long: {
      mode: "all",
      conditions: [
        {
          left: { type: "indicator", indicatorId: "rsi_14" },
          op: "crossAbove",
          right: { type: "constant", value: 40 },
        },
      ],
    },
    short: {
      mode: "all",
      conditions: [
        {
          left: { type: "indicator", indicatorId: "rsi_14" },
          op: "crossBelow",
          right: { type: "constant", value: 60 },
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
          right: { type: "constant", value: 55 },
        },
      ],
    },
    short: {
      mode: "all",
      conditions: [
        {
          left: { type: "indicator", indicatorId: "rsi_14" },
          op: "lt",
          right: { type: "constant", value: 45 },
        },
      ],
    },
  },
  risk: {
    ...DEFAULT_RISK,
    positionSizePct: 100,
    stopLossPct: 1,
    takeProfitPct: 2,
    maxBarsInTrade: 48,
    stopLossMode: "percent",
    takeProfitMode: "percent",
    trailingMode: "atr",
    trailingAtrMultiple: 1,
    breakevenEnabled: true,
    breakevenTriggerPct: 0.8,
  },
  costs: { spreadPct: 0.01, commissionPct: 0.02, slippagePct: 0.01 },
};

export const goldTrend4hStrategy: Strategy = {
  schemaVersion: SCHEMA_VERSION,
  name: "Oro · tendencia 4h",
  model: "trendFollowing",
  description:
    "Sigue la tendencia del oro con EMA 200 y compra retrocesos del RSI. Stop 2 %, objetivo 6 %.",
  market: "forex",
  symbol: "XAUUSD",
  timeframe: "4h",
  direction: "both",
  reverseOnOpposite: true,
  indicators: [
    { id: "ema_200", kind: "ema", period: 200, source: "close" },
    { id: "rsi_14", kind: "rsi", period: 14, source: "close" },
  ],
  entry: {
    long: {
      mode: "all",
      conditions: [
        {
          left: { type: "price", field: "close" },
          op: "gt",
          right: { type: "indicator", indicatorId: "ema_200" },
        },
        {
          left: { type: "indicator", indicatorId: "rsi_14" },
          op: "crossAbove",
          right: { type: "constant", value: 40 },
        },
      ],
    },
    short: {
      mode: "all",
      conditions: [
        {
          left: { type: "price", field: "close" },
          op: "lt",
          right: { type: "indicator", indicatorId: "ema_200" },
        },
        {
          left: { type: "indicator", indicatorId: "rsi_14" },
          op: "crossBelow",
          right: { type: "constant", value: 60 },
        },
      ],
    },
  },
  exit: {
    long: {
      mode: "all",
      conditions: [
        {
          left: { type: "price", field: "close" },
          op: "crossBelow",
          right: { type: "indicator", indicatorId: "ema_200" },
        },
      ],
    },
    short: {
      mode: "all",
      conditions: [
        {
          left: { type: "price", field: "close" },
          op: "crossAbove",
          right: { type: "indicator", indicatorId: "ema_200" },
        },
      ],
    },
  },
  risk: {
    ...DEFAULT_RISK,
    positionSizePct: 100,
    stopLossPct: 2,
    takeProfitPct: 6,
    maxBarsInTrade: null,
    stopLossMode: "percent",
    takeProfitMode: "percent",
    trailingMode: "atr",
    trailingAtrMultiple: 2,
    breakevenEnabled: true,
    breakevenTriggerPct: 1.5,
  },
  costs: { spreadPct: 0.02, commissionPct: 0.01, slippagePct: 0.01 },
};

export const strategyPresets: Strategy[] = [
  emaCrossStrategy,
  rsiMeanReversionStrategy,
  engulfingTrendStrategy,
  breakoutStrategy,
  rsiTrailingEurUsdStrategy,
  engulfingGoldStrategy,
  engulfingEthStrategy,
  rsiCrypto15mStrategy,
  rsiLtcStrategy,
  rsiCrypto5mStrategy,
  goldTrend4hStrategy,
];

export function cloneStrategy(strategy: Strategy): Strategy {
  return JSON.parse(JSON.stringify(strategy)) as Strategy;
}
