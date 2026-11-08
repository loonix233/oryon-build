import { describe, expect, it } from "vitest";
import type {
  BacktestMetrics,
  BacktestResult,
  BenchmarkMetrics,
} from "@/lib/backtest/types";
import { explainBacktest } from "@/lib/backtest/explain";

function result(overrides: Partial<BacktestMetrics> = {}): BacktestResult {
  const benchmark: BenchmarkMetrics = {
    returnPct: 6,
    maxDrawdownPct: 10,
    sharpe: 0.8,
    finalEquity: 10_600,
  };

  const metrics: BacktestMetrics = {
    totalTrades: 30,
    wins: 18,
    losses: 12,
    winRatePct: 60,
    netProfit: 1_200,
    netProfitPct: 12,
    grossProfit: 2_000,
    grossLoss: 800,
    profitFactor: 2.5,
    maxDrawdownPct: 8,
    avgTradePct: 0.4,
    avgWinPct: 1.1,
    avgLossPct: -0.6,
    expectancyPct: 0.4,
    sharpe: 1.4,
    exposurePct: 35,
    totalCosts: 20,
    barsInTest: 1_500,
    benchmark,
    statistics: {
      perBarSharpe: 0.05,
      probabilisticSharpe: 0.97,
      deflatedSharpe: 0.9,
      trials: 20,
      skewness: 0,
      kurtosis: 3,
    },
    ...overrides,
  };

  return {
    strategyName: "Prueba",
    symbol: "BTCUSDT",
    market: "crypto",
    timeframe: "1h",
    initialEquity: 10_000,
    finalEquity: 11_200,
    startedAt: 0,
    finishedAt: 1,
    metrics,
    trades: [],
    equityCurve: [
      { time: 0, equity: 10_000, drawdownPct: 0 },
      { time: 1, equity: 11_200, drawdownPct: 0 },
    ],
    benchmarkEquityCurve: [
      { time: 0, equity: 10_000, drawdownPct: 0 },
      { time: 1, equity: 10_600, drawdownPct: 0 },
    ],
    benchmark,
    warnings: [],
  };
}

describe("explicación del backtest", () => {
  it("menciona retorno, drawdown, benchmark y DSR", () => {
    const explanation = explainBacktest(result());

    expect(explanation.tone).toBe("positive");
    expect(explanation.points.join(" ")).toContain("Retorno neto");
    expect(explanation.points.join(" ")).toContain("drawdown");
    expect(explanation.points.join(" ")).toContain("Comprar y mantener");
    expect(explanation.points.join(" ")).toContain("DSR");
    expect(explanation.disclaimer).toContain("backtest");
  });

  it("marca como negativa una estrategia que pierde", () => {
    const explanation = explainBacktest(
      result({ netProfitPct: -5, profitFactor: 0.8 }),
    );

    expect(explanation.tone).toBe("negative");
    expect(explanation.title).toContain("no justifica");
  });

  it("avisa cuando la muestra es corta", () => {
    const explanation = explainBacktest(
      result({ barsInTest: 120, totalTrades: 5 }),
    );

    expect(explanation.points.join(" ")).toContain("poca muestra");
  });
});
