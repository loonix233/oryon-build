import { describe, expect, it } from "vitest";
import { detectPattern } from "@/lib/backtest/patterns";
import { evaluateCondition } from "@/lib/backtest/evaluate";
import type { Candle } from "@/lib/market/types";

function candle(
  index: number,
  open: number,
  high: number,
  low: number,
  close: number,
): Candle {
  return { time: index * 60_000, open, high, low, close, volume: 1 };
}

describe("patrones de velas", () => {
  it("detecta una envolvente alcista", () => {
    const candles = [
      candle(0, 10, 10.2, 8.8, 9),
      candle(1, 8.9, 10.3, 8.7, 10.1),
    ];
    expect(detectPattern(candles, 1, "bullishEngulfing")).toBe(true);
    expect(detectPattern(candles, 1, "bearishEngulfing")).toBe(false);
  });

  it("detecta una envolvente bajista", () => {
    const candles = [
      candle(0, 9, 10.2, 8.8, 10),
      candle(1, 10.1, 10.3, 8.7, 8.9),
    ];
    expect(detectPattern(candles, 1, "bearishEngulfing")).toBe(true);
  });

  it("detecta martillo y estrella fugaz", () => {
    const hammer = [candle(0, 10, 10.15, 9, 10.1)];
    expect(detectPattern(hammer, 0, "hammer")).toBe(true);
    expect(detectPattern(hammer, 0, "shootingStar")).toBe(false);

    const star = [candle(0, 10.1, 11.1, 9.95, 10)];
    expect(detectPattern(star, 0, "shootingStar")).toBe(true);
    expect(detectPattern(star, 0, "hammer")).toBe(false);
  });

  it("detecta doji", () => {
    const candles = [candle(0, 10, 10.5, 9.5, 10.01)];
    expect(detectPattern(candles, 0, "doji")).toBe(true);
  });

  it("detecta ruptura de máximo y de mínimo", () => {
    const candles: Candle[] = [];
    for (let index = 0; index < 5; index += 1) {
      candles.push(candle(index, 10, 10.5, 9.5, 10));
    }
    candles.push(candle(5, 10, 11.2, 9.9, 11));

    expect(detectPattern(candles, 5, "breakoutHigh", 5)).toBe(true);
    expect(detectPattern(candles, 5, "breakoutLow", 5)).toBe(false);

    candles[5] = candle(5, 10, 10.1, 8.8, 9);
    expect(detectPattern(candles, 5, "breakoutLow", 5)).toBe(true);
  });

  it("no dispara una ruptura sin historial suficiente", () => {
    const candles = [candle(0, 10, 11, 9, 10)];
    expect(detectPattern(candles, 0, "breakoutHigh", 20)).toBe(false);
  });

  it("se evalúa como condición > 0", () => {
    const candles = [
      candle(0, 10, 10.2, 8.8, 9),
      candle(1, 8.9, 10.3, 8.7, 10.1),
    ];
    const condition = {
      left: {
        type: "pattern" as const,
        pattern: "bullishEngulfing" as const,
        bars: 20,
      },
      op: "gt" as const,
      right: { type: "constant" as const, value: 0 },
    };
    expect(evaluateCondition(condition, candles, {}, 1)).toBe(true);
  });
});

describe("integración con el esquema y MQL5", () => {
  it("valida los presets con patrones", async () => {
    const { strategySchema } = await import("@/lib/strategy/schema");
    const { breakoutStrategy, engulfingTrendStrategy } = await import(
      "@/lib/strategy/presets"
    );
    expect(strategySchema.safeParse(breakoutStrategy).success).toBe(true);
    expect(strategySchema.safeParse(engulfingTrendStrategy).success).toBe(true);
  });

  it("genera las funciones de patrón en el EA", async () => {
    const { exportToMql5 } = await import("@/lib/strategy/mql5");
    const { breakoutStrategy } = await import("@/lib/strategy/presets");
    const result = exportToMql5(breakoutStrategy);
    expect(result.code).toContain("PatBreakHigh");
    expect(result.code).toContain("PatBreakLow");
    expect(result.code).toMatch(/MIN_BARS = (2[5-9]|[3-9]\d)/);
  });
});
