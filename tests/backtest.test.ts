import { describe, expect, it } from "vitest";
import { runBacktest } from "@/lib/backtest/engine";
import { emaCrossStrategy } from "@/lib/strategy/presets";
import { generateCandles } from "@/lib/market/synthetic";

const candles = generateCandles({
  symbol: "BTCUSD",
  market: "crypto",
  timeframe: "1h",
  bars: 600,
});

describe("generateCandles", () => {
  it("es determinista para la misma semilla", () => {
    const again = generateCandles({
      symbol: "BTCUSD",
      market: "crypto",
      timeframe: "1h",
      bars: 600,
    });

    expect(again).toEqual(candles);
  });

  it("produce velas coherentes y consecutivas", () => {
    expect(candles).toHaveLength(600);

    for (const candle of candles) {
      expect(candle.high).toBeGreaterThanOrEqual(
        Math.max(candle.open, candle.close),
      );
      expect(candle.low).toBeLessThanOrEqual(
        Math.min(candle.open, candle.close),
      );
      expect(candle.low).toBeGreaterThan(0);
    }

    expect(candles[1].time - candles[0].time).toBe(60 * 60 * 1000);
  });
});

describe("runBacktest", () => {
  it("es determinista y respeta el tamaño de la muestra", () => {
    const first = runBacktest(emaCrossStrategy, candles);
    const second = runBacktest(emaCrossStrategy, candles);

    expect(second.finalEquity).toBe(first.finalEquity);
    expect(second.trades).toEqual(first.trades);
    expect(second.metrics).toEqual(first.metrics);

    expect(first.equityCurve).toHaveLength(candles.length);
    expect(first.metrics.barsInTest).toBe(candles.length);
    expect(first.startedAt).toBe(candles[0].time);
    expect(first.finishedAt).toBe(candles[candles.length - 1].time);
    expect(first.metrics.totalTrades).toBeGreaterThan(0);
    expect(first.trades.length).toBeLessThanOrEqual(500);
  });

  it("calcula las métricas a partir de las operaciones", () => {
    const result = runBacktest(emaCrossStrategy, candles);
    const { metrics } = result;

    expect(metrics.wins + metrics.losses).toBeLessThanOrEqual(
      metrics.totalTrades,
    );
    expect(metrics.winRatePct).toBeGreaterThanOrEqual(0);
    expect(metrics.winRatePct).toBeLessThanOrEqual(100);
    expect(metrics.maxDrawdownPct).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(metrics.netProfitPct)).toBe(true);
    expect(Number.isFinite(result.finalEquity)).toBe(true);
  });

  it("respeta el equity inicial y el límite de operaciones devueltas", () => {
    const result = runBacktest(emaCrossStrategy, candles, {
      initialEquity: 5_000,
      maxTradesReturned: 3,
    });

    expect(result.initialEquity).toBe(5_000);
    expect(result.trades.length).toBeLessThanOrEqual(3);
  });

  it("avisa cuando hay muy pocas velas", () => {
    const result = runBacktest(emaCrossStrategy, candles.slice(0, 10));

    expect(result.warnings.length).toBeGreaterThan(0);
    expect(result.metrics.barsInTest).toBe(10);
  });
});
