import { describe, expect, it } from "vitest";
import {
  applyOptimization,
  optimizeStrategy,
  validateOptimizeAxes,
} from "@/lib/backtest/optimize";
import { generateCandles } from "@/lib/market/synthetic";
import { emaCrossStrategy } from "@/lib/strategy/presets";
import { DEFAULT_RISK, type Strategy } from "@/lib/strategy/schema";

const candles = generateCandles({
  symbol: "BTCUSD",
  market: "crypto",
  timeframe: "1h",
  bars: 300,
});

function alwaysLong(entryAbove = 0): Strategy {
  return {
    schemaVersion: 1,
    name: "Siempre largo",
    description: "",
    market: "crypto",
    symbol: "BTCUSD",
    timeframe: "1h",
    direction: "long",
    reverseOnOpposite: false,
    indicators: [],
    entry: {
      long: {
        mode: "all",
        conditions: [
          {
            left: { type: "price", field: "close" },
            op: "gt",
            right: { type: "constant", value: entryAbove },
          },
        ],
      },
      short: null,
    },
    exit: { long: null, short: null },
    risk: {
      ...DEFAULT_RISK,
      positionSizePct: 100,
      stopLossPct: 2,
      takeProfitPct: 4,
      maxBarsInTrade: null,
    },
    costs: { spreadPct: 0, commissionPct: 0, slippagePct: 0 },
  };
}

describe("applyOptimization", () => {
  it("cambia periodos y riesgo sin mutar la estrategia original", () => {
    const next = applyOptimization(emaCrossStrategy, {
      "indicator:ema_fast": 12,
      "indicator:ema_slow": 40,
      stopLossPct: 1.5,
      takeProfitPct: 3,
      maxBarsInTrade: 48,
    });

    expect(next.indicators.find((item) => item.id === "ema_fast")?.period).toBe(
      12,
    );
    expect(next.indicators.find((item) => item.id === "ema_slow")?.period).toBe(
      40,
    );
    expect(next.risk.stopLossPct).toBe(1.5);
    expect(next.risk.takeProfitPct).toBe(3);
    expect(next.risk.maxBarsInTrade).toBe(48);

    expect(
      emaCrossStrategy.indicators.find((item) => item.id === "ema_fast")
        ?.period,
    ).toBe(20);
    expect(emaCrossStrategy.risk.stopLossPct).toBe(2);
  });
});

describe("validateOptimizeAxes", () => {
  it("limpia, ordena y deduplica los valores", () => {
    const result = validateOptimizeAxes(emaCrossStrategy, [
      { key: "indicator:ema_fast", values: [20, 10, 20] },
      { key: "stopLossPct", values: [2, 1] },
    ]);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.axes).toEqual([
      { key: "indicator:ema_fast", values: [10, 20] },
      { key: "stopLossPct", values: [1, 2] },
    ]);
  });

  it("rechaza ejes desconocidos, repetidos o con un solo valor", () => {
    expect(
      validateOptimizeAxes(emaCrossStrategy, [
        { key: "indicator:inexistente", values: [1, 2] },
      ]).ok,
    ).toBe(false);

    expect(
      validateOptimizeAxes(emaCrossStrategy, [
        { key: "stopLossPct", values: [1, 2] },
        { key: "stopLossPct", values: [3, 4] },
      ]).ok,
    ).toBe(false);

    expect(
      validateOptimizeAxes(emaCrossStrategy, [
        { key: "stopLossPct", values: [2] },
      ]).ok,
    ).toBe(false);
  });

  it("rechaza valores no enteros o fuera de rango", () => {
    expect(
      validateOptimizeAxes(emaCrossStrategy, [
        { key: "indicator:ema_fast", values: [10, 12.5] },
      ]).ok,
    ).toBe(false);

    expect(
      validateOptimizeAxes(emaCrossStrategy, [
        { key: "indicator:ema_fast", values: [0, 10] },
      ]).ok,
    ).toBe(false);

    expect(
      validateOptimizeAxes(emaCrossStrategy, [
        { key: "stopLossPct", values: [2, 101] },
      ]).ok,
    ).toBe(false);
  });

  it("limita el número total de combinaciones", () => {
    const twelve = Array.from({ length: 12 }, (_, index) => index + 1);

    const result = validateOptimizeAxes(emaCrossStrategy, [
      { key: "indicator:ema_fast", values: twelve },
      { key: "indicator:ema_slow", values: twelve },
      { key: "stopLossPct", values: twelve },
      { key: "takeProfitPct", values: twelve },
      { key: "maxBarsInTrade", values: twelve },
    ]);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors[0]).toContain("máximo");
  });
});

describe("optimizeStrategy", () => {
  const axes = [
    { key: "stopLossPct", values: [1, 2] },
    { key: "takeProfitPct", values: [3, 4] },
  ];

  it("evalúa todas las combinaciones y ordena por puntuación", () => {
    const result = optimizeStrategy(alwaysLong(), candles, axes, {
      objective: "netProfit",
    });

    expect(result.combinations).toBe(4);
    expect(result.discarded).toBe(0);
    expect(result.results.length).toBe(4);
    expect(result.baseline.metrics.totalTrades).toBeGreaterThan(0);

    for (let index = 1; index < result.results.length; index += 1) {
      expect(result.results[index - 1].score).toBeGreaterThanOrEqual(
        result.results[index].score,
      );
    }

    expect(Object.keys(result.results[0].params).sort()).toEqual([
      "stopLossPct",
      "takeProfitPct",
    ]);
  });

  it("es determinista y respeta el límite de resultados", () => {
    const first = optimizeStrategy(alwaysLong(), candles, axes, {
      objective: "balanced",
      top: 2,
    });
    const second = optimizeStrategy(alwaysLong(), candles, axes, {
      objective: "balanced",
      top: 2,
    });

    expect(first).toEqual(second);
    expect(first.results.length).toBe(2);
  });

  it("descarta combinaciones sin operaciones", () => {
    const result = optimizeStrategy(alwaysLong(1e9), candles, axes);

    expect(result.combinations).toBe(4);
    expect(result.discarded).toBe(4);
    expect(result.results).toEqual([]);
    expect(result.baseline.metrics.totalTrades).toBe(0);
  });
});
