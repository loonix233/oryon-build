import { describe, expect, it } from "vitest";
import { MAX_OPTIMIZE_COMBINATIONS } from "@/lib/backtest/optimize";
import {
  buildEasyAxes,
  meetsEasyQualityTarget,
  pickBetterCandidate,
} from "@/lib/strategy/easy-optimize";
import {
  emaCrossStrategy,
  rsiMeanReversionStrategy,
} from "@/lib/strategy/presets";

function combinations(axes: Array<{ values: number[] }>) {
  return axes.reduce((total, axis) => total * axis.values.length, 1);
}

describe("buildEasyAxes", () => {
  it("optimiza los múltiplos ATR que usa la plantilla", () => {
    const axes = buildEasyAxes(emaCrossStrategy);
    const keys = axes.map((axis) => axis.key);

    expect(keys).toContain("stopLossAtrMultiple");
    expect(keys).toContain("takeProfitAtrMultiple");
    expect(keys).toContain("indicator:ema_fast");
    expect(keys).toContain("indicator:ema_slow");
    expect(keys).not.toContain("stopLossPct");
    expect(keys).not.toContain("takeProfitPct");
    expect(combinations(axes)).toBeLessThanOrEqual(MAX_OPTIMIZE_COMBINATIONS);
  });

  it("usa porcentajes y velas cuando la plantilla trabaja así", () => {
    const axes = buildEasyAxes(rsiMeanReversionStrategy);
    const keys = axes.map((axis) => axis.key);

    expect(keys).toContain("takeProfitPct");
    expect(keys).toContain("maxBarsInTrade");
    expect(keys).toContain("trailingPct");
    expect(keys).toContain("indicator:rsi_14");
    // El stop es por swing: no hay un stopLossPct que el motor aplique.
    expect(keys).not.toContain("stopLossPct");
    expect(combinations(axes)).toBeLessThanOrEqual(MAX_OPTIMIZE_COMBINATIONS);
  });

  it("no propone ejes para estrategias sin nada que mover", () => {
    const axes = buildEasyAxes({
      ...emaCrossStrategy,
      indicators: [],
      risk: {
        ...emaCrossStrategy.risk,
        stopLossMode: "none",
        takeProfitMode: "none",
        trailingMode: "none",
        breakevenEnabled: false,
        maxBarsInTrade: null,
      },
    });

    expect(axes).toEqual([]);
  });
});

describe("pickBetterCandidate", () => {
  const base = {
    score: 100,
    metrics: { totalTrades: 30, winRatePct: 60, netProfitPct: 8 },
  };

  it("prefiere el que alcanza el objetivo de calidad aunque puntúe menos", () => {
    const highWin = {
      score: 90,
      metrics: { totalTrades: 30, winRatePct: 75, netProfitPct: 1 },
    };

    expect(pickBetterCandidate(base, highWin)).toBe(highWin);
    expect(meetsEasyQualityTarget(highWin)).toBe(true);
  });

  it("descarta win rates altos con pérdidas o con muy pocas operaciones", () => {
    expect(
      meetsEasyQualityTarget({
        score: 0,
        metrics: { totalTrades: 30, winRatePct: 80, netProfitPct: -1 },
      }),
    ).toBe(false);
    expect(
      meetsEasyQualityTarget({
        score: 0,
        metrics: { totalTrades: 4, winRatePct: 90, netProfitPct: 2 },
      }),
    ).toBe(false);
  });
});
