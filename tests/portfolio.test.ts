import { describe, expect, it } from "vitest";
import {
  runPortfolioBacktest,
  type PortfolioLegInput,
} from "@/lib/backtest/portfolio";
import type { Candle } from "@/lib/market/types";
import { generateCandles } from "@/lib/market/synthetic";
import { emaCrossStrategy } from "@/lib/strategy/presets";
import type { Strategy } from "@/lib/strategy/schema";

function leg(
  symbol: string,
  candles: Candle[],
  strategy: Strategy = emaCrossStrategy,
  versionId = `v-${symbol}`,
): PortfolioLegInput {
  return {
    versionId,
    strategyId: `s-${symbol}`,
    strategyName: `${strategy.name} ${symbol}`,
    version: 1,
    strategy: { ...strategy, symbol },
    candles,
  };
}

const btc = generateCandles({
  symbol: "BTCUSD",
  market: "crypto",
  timeframe: "1h",
  bars: 600,
});

const eth = generateCandles({
  symbol: "ETHUSD",
  market: "crypto",
  timeframe: "1h",
  bars: 600,
});

describe("runPortfolioBacktest", () => {
  it("es determinista y devuelve métricas conjuntas", () => {
    const legs = [leg("BTCUSD", btc), leg("ETHUSD", eth)];
    const first = runPortfolioBacktest(legs, { initialEquity: 10_000 });
    const second = runPortfolioBacktest(legs, { initialEquity: 10_000 });

    expect(second.finalEquity).toBe(first.finalEquity);
    expect(second.trades).toEqual(first.trades);
    expect(second.metrics).toEqual(first.metrics);

    expect(first.legs).toHaveLength(2);
    expect(first.equityCurve.length).toBeGreaterThan(0);
    expect(first.metrics.barsInTest).toBeGreaterThan(0);
    expect(Number.isFinite(first.finalEquity)).toBe(true);
    expect(first.metrics.totalTrades).toBeGreaterThan(0);
    expect(first.correlation?.symbols).toEqual(["BTCUSD", "ETHUSD"]);
  });

  it("respeta el máximo de posiciones simultáneas y lo registra", () => {
    // Mismas velas y misma estrategia: las señales coinciden en el tiempo.
    const legs = [leg("BTCUSD", btc), leg("ETHUSD", btc)];
    const result = runPortfolioBacktest(legs, {
      initialEquity: 10_000,
      maxConcurrentPositions: 1,
      maxGrossExposurePct: 500,
      maxPortfolioRiskPct: 50,
    });

    expect(result.limits.peakConcurrent).toBeLessThanOrEqual(1);
    expect(result.limits.blockedByConcurrency).toBeGreaterThan(0);
  });

  it("reduce el tamaño cuando dos símbolos están muy correlacionados", () => {
    const legs = [leg("BTCUSD", btc), leg("ETHUSD", btc)];
    const result = runPortfolioBacktest(legs, {
      initialEquity: 10_000,
      maxConcurrentPositions: 6,
      maxGrossExposurePct: 500,
      maxPortfolioRiskPct: 50,
      correlationThreshold: 0.5,
      correlationPenalty: 1,
    });

    expect(result.correlation?.average).toBeCloseTo(1, 6);
    expect(result.correlation?.max).toBeCloseTo(1, 6);
    expect(result.limits.scaledByCorrelation).toBeGreaterThan(0);
  });

  it("cierra la cartera al alcanzar la pérdida diaria", () => {
    const start = Date.UTC(2023, 0, 2);
    const crash: Candle[] = Array.from({ length: 30 }, (_, index) => {
      const price = index < 3 ? 100 + index : 100 - (index - 2) * 5;
      return {
        time: start + index * 3_600_000,
        open: price,
        high: price + 1,
        low: price - 1,
        close: price,
        volume: 1_000,
      };
    });

    const alwaysLong: Strategy = {
      ...emaCrossStrategy,
      name: "Siempre largo",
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
      direction: "long",
      reverseOnOpposite: false,
      risk: {
        ...emaCrossStrategy.risk,
        positionSizePct: 100,
        stopLossMode: "none",
        takeProfitMode: "none",
        maxBarsInTrade: null,
        trailingMode: "none",
        trailingTakeProfitMode: "none",
        breakevenEnabled: false,
      },
      costs: { spreadPct: 0, commissionPct: 0, slippagePct: 0 },
    };

    const result = runPortfolioBacktest(
      [leg("BTCUSD", crash, alwaysLong), leg("ETHUSD", crash, alwaysLong)],
      {
        initialEquity: 10_000,
        maxConcurrentPositions: 6,
        maxGrossExposurePct: 250,
        maxPortfolioRiskPct: 50,
        maxDailyLossPct: 5,
      },
    );

    expect(result.limits.dailyLossHits).toBeGreaterThanOrEqual(1);
    expect(result.finalEquity).toBeLessThan(10_000);
  });
});
