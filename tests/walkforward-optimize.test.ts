import { describe, expect, it } from "vitest";
import { walkForwardOptimize } from "@/lib/backtest/walkforward-optimize";
import { generateCandles } from "@/lib/market/synthetic";
import { DEFAULT_RISK, type Strategy } from "@/lib/strategy/schema";

const candles = generateCandles({
  symbol: "BTCUSD",
  market: "crypto",
  timeframe: "1h",
  bars: 1_200,
});

function alwaysLong(): Strategy {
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
            right: { type: "constant", value: 0 },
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

const axes = [
  { key: "stopLossPct", values: [1, 2] },
  { key: "takeProfitPct", values: [3, 4] },
];

describe("walkForwardOptimize", () => {
  it("divide la muestra en tramos contiguos y sin solapes", () => {
    const result = walkForwardOptimize(alwaysLong(), candles, axes, {
      folds: 3,
    });

    expect(result.requestedFolds).toBe(3);
    expect(result.usedFolds).toBe(3);
    expect(result.folds).toHaveLength(3);

    const [first, second, third] = result.folds;

    expect(first.trainBars).toBe(300);
    expect(first.testBars).toBe(300);
    expect(second.trainBars).toBe(600);
    expect(second.testBars).toBe(300);
    expect(third.trainBars).toBe(900);
    expect(third.testBars).toBe(300);

    // Entrenamiento anclado: cada tramo empieza en la primera vela.
    expect(first.trainFrom).toBe(candles[0].time);
    expect(second.trainFrom).toBe(candles[0].time);
    expect(third.trainFrom).toBe(candles[0].time);

    // El test empieza en la vela siguiente al entrenamiento y no se solapa.
    const step = candles[1].time - candles[0].time;
    expect(first.testFrom - first.trainTo).toBe(step);
    expect(second.testFrom - second.trainTo).toBe(step);
    expect(third.testTo).toBe(candles[candles.length - 1].time);
    expect(first.testTo).toBeLessThan(second.testFrom);
    expect(second.testTo).toBeLessThan(third.testFrom);
  });

  it("elige parámetros en el entrenamiento y los mide en el test", () => {
    const result = walkForwardOptimize(alwaysLong(), candles, axes, {
      folds: 2,
      objective: "netProfit",
    });

    for (const fold of result.folds) {
      expect(fold.params).not.toBeNull();
      expect(Object.keys(fold.params ?? {}).sort()).toEqual([
        "stopLossPct",
        "takeProfitPct",
      ]);
      expect(fold.train?.metrics.totalTrades).toBeGreaterThan(0);
      expect(fold.test?.metrics.totalTrades).toBeGreaterThan(0);
      expect(fold.baselineTest.metrics.totalTrades).toBeGreaterThan(0);
    }
  });

  it("es determinista", () => {
    const first = walkForwardOptimize(alwaysLong(), candles, axes, {
      folds: 3,
      objective: "balanced",
    });
    const second = walkForwardOptimize(alwaysLong(), candles, axes, {
      folds: 3,
      objective: "balanced",
    });

    expect(first).toEqual(second);
  });

  it("encadena el retorno out-of-sample y cuenta los tramos que baten a la base", () => {
    const result = walkForwardOptimize(alwaysLong(), candles, axes, {
      folds: 3,
    });

    const compounded =
      (result.folds.reduce(
        (total, fold) => total * (1 + (fold.test?.metrics.netProfitPct ?? 0) / 100),
        1,
      ) -
        1) *
      100;

    expect(result.compoundedTestPct).toBeCloseTo(compounded, 10);

    const beats = result.folds.filter(
      (fold) =>
        (fold.test?.metrics.netProfitPct ?? 0) >
        fold.baselineTest.metrics.netProfitPct,
    ).length;

    expect(result.beatsBaselineFolds).toBe(beats);
    expect(result.profitableFolds).toBe(
      result.folds.filter(
        (fold) => (fold.test?.metrics.netProfitPct ?? 0) > 0,
      ).length,
    );
  });

  it("recorta los tramos cuando la muestra no da para todos", () => {
    const short = generateCandles({
      symbol: "BTCUSD",
      market: "crypto",
      timeframe: "1h",
      bars: 400,
    });

    const result = walkForwardOptimize(alwaysLong(), short, axes, {
      folds: 4,
    });

    expect(result.requestedFolds).toBe(4);
    expect(result.usedFolds).toBe(2);
    expect(result.folds).toHaveLength(2);
  });

  it("devuelve cero tramos si no hay velas suficientes", () => {
    const tiny = generateCandles({
      symbol: "BTCUSD",
      market: "crypto",
      timeframe: "1h",
      bars: 200,
    });

    const result = walkForwardOptimize(alwaysLong(), tiny, axes, { folds: 3 });

    expect(result.usedFolds).toBe(0);
    expect(result.folds).toEqual([]);
    expect(result.compoundedTestPct).toBe(0);
    expect(result.totalRuns).toBe(0);
  });
});
