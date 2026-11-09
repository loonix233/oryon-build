import { describe, expect, it } from "vitest";
import { runBacktest } from "@/lib/backtest/engine";
import { evaluateGroup, type EvaluationContext } from "@/lib/backtest/evaluate";
import { resampleCandles } from "@/lib/backtest/higher-timeframe";
import { positionNotional } from "@/lib/backtest/sizing";
import { isTradingTime, sessionAt } from "@/lib/backtest/time";
import { generateCandles } from "@/lib/market/synthetic";
import { emaCrossStrategy } from "@/lib/strategy/presets";
import type { Strategy } from "@/lib/strategy/schema";

const candles = generateCandles({
  symbol: "BTCUSD",
  market: "crypto",
  timeframe: "1h",
  bars: 900,
});

function clone(overrides: Partial<Strategy> = {}): Strategy {
  return {
    ...emaCrossStrategy,
    ...overrides,
    risk: { ...emaCrossStrategy.risk, ...(overrides.risk ?? {}) },
    costs: { ...emaCrossStrategy.costs, ...(overrides.costs ?? {}) },
  };
}

describe("realismo del backtest", () => {
  it("clasifica las sesiones por hora UTC", () => {
    expect(sessionAt(Date.UTC(2026, 0, 5, 2))).toBe("asia");
    expect(sessionAt(Date.UTC(2026, 0, 5, 9))).toBe("london");
    expect(sessionAt(Date.UTC(2026, 0, 5, 13))).toBe("overlap");
    expect(sessionAt(Date.UTC(2026, 0, 5, 18))).toBe("newYork");
    expect(sessionAt(Date.UTC(2026, 0, 5, 22))).toBe("offHours");
  });

  it("respeta el filtro de días, horas y sesiones", () => {
    const monday = Date.UTC(2026, 0, 5, 10);
    expect(
      isTradingTime(
        {
          enabled: true,
          days: [1],
          startHourUtc: 8,
          endHourUtc: 12,
          sessions: ["london"],
        },
        monday,
      ),
    ).toBe(true);

    expect(
      isTradingTime(
        {
          enabled: true,
          days: [2],
          startHourUtc: 8,
          endHourUtc: 12,
          sessions: ["london"],
        },
        monday,
      ),
    ).toBe(false);

    expect(
      isTradingTime(
        {
          enabled: true,
          days: [1],
          startHourUtc: 22,
          endHourUtc: 2,
          sessions: [],
        },
        Date.UTC(2026, 0, 5, 23),
      ),
    ).toBe(true);
  });

  it("calcula el tamaño desde la distancia real al stop", () => {
    const onePercent = positionNotional({
      equity: 10_000,
      risk: {
        ...emaCrossStrategy.risk,
        sizingMode: "riskPct",
        riskPerTradePct: 1,
        maxLeverage: 1,
      },
      entry: 100,
      stopPrice: 99,
    });
    expect(onePercent.mode).toBe("riskPct");
    expect(onePercent.notional).toBeCloseTo(10_000);
    expect(onePercent.riskAmount).toBeCloseTo(100);
    expect(onePercent.capped).toBe(false);

    const capped = positionNotional({
      equity: 10_000,
      risk: {
        ...emaCrossStrategy.risk,
        sizingMode: "riskPct",
        riskPerTradePct: 1,
        maxLeverage: 1,
      },
      entry: 100,
      stopPrice: 99.5,
    });
    expect(capped.notional).toBeCloseTo(10_000);
    expect(capped.capped).toBe(true);
  });

  it("aplica swap y spread por sesión al resultado", () => {
    const base = runBacktest(clone(), candles);
    const withSwap = runBacktest(
      clone({ costs: { ...emaCrossStrategy.costs, swapLongPctPerDay: 0.5, swapShortPctPerDay: 0.5 } }),
      candles,
    );
    const withWideSpread = runBacktest(
      clone({
        costs: {
          ...emaCrossStrategy.costs,
          spreadBySession: {
            asia: 3,
            london: 3,
            overlap: 3,
            newYork: 3,
            offHours: 3,
          },
        },
      }),
      candles,
    );

    expect(base.metrics.totalTrades).toBeGreaterThan(0);
    expect(withSwap.finalEquity).toBeLessThan(base.finalEquity);
    expect(withWideSpread.metrics.totalCosts).toBeGreaterThan(
      base.metrics.totalCosts,
    );
  });

  it("evalúa una condición de temporalidad superior solo con velas cerradas", () => {
    const resampled = resampleCandles(candles, "4h");
    const context: EvaluationContext = {
      baseTimeframe: "1h",
      higherTimeframes: {
        "4h": {
          candles: resampled,
          indicators: {},
          closeTimes: resampled.map((candle) => candle.time + 240 * 60_000),
        },
      },
    };
    const group = {
      mode: "all" as const,
      conditions: [
        {
          left: {
            type: "higherTimeframe" as const,
            timeframe: "4h" as const,
            source: "price" as const,
            field: "close" as const,
          },
          op: "gt" as const,
          right: { type: "constant" as const, value: 0 },
        },
      ],
    };

    expect(evaluateGroup(group, candles, {}, 0, context)).toBe(false);
    expect(evaluateGroup(group, candles, {}, 10, context)).toBe(true);
  });
});
