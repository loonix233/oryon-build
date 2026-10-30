import { describe, expect, it } from "vitest";
import {
  computeSensitivity,
  sensitivityAxes,
} from "@/lib/backtest/sensitivity";
import type { OptimizeAxis } from "@/lib/backtest/optimize";
import { generateCandles } from "@/lib/market/synthetic";
import { DEFAULT_RISK, type Strategy } from "@/lib/strategy/schema";

const candles = generateCandles({
  symbol: "BTCUSD",
  market: "crypto",
  timeframe: "1h",
  bars: 400,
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

const axes: [OptimizeAxis, OptimizeAxis] = [
  { key: "stopLossPct", values: [1, 2] },
  { key: "takeProfitPct", values: [3, 4] },
];

describe("computeSensitivity", () => {
  it("genera la rejilla completa en orden de filas", () => {
    const result = computeSensitivity(
      alwaysLong(),
      candles,
      [axes[0], axes[1]],
      "netProfit",
    );

    expect(result.totalCells).toBe(4);
    expect(result.cells).toHaveLength(4);
    expect(result.x.values).toEqual([1, 2]);
    expect(result.y.values).toEqual([3, 4]);

    expect(result.cells.map((cell) => [cell.xValue, cell.yValue])).toEqual([
      [1, 3],
      [2, 3],
      [1, 4],
      [2, 4],
    ]);

    expect(result.cells.every((cell) => cell.metrics.totalTrades > 0)).toBe(
      true,
    );
    expect(result.activeCells).toBe(4);
    expect(result.best).not.toBeNull();
  });

  it("elige como mejor la celda con mayor retorno", () => {
    const result = computeSensitivity(
      alwaysLong(),
      candles,
      [axes[0], axes[1]],
      "netProfit",
    );

    const bestValue = Math.max(
      ...result.cells.map((cell) => cell.value ?? -Infinity),
    );

    expect(result.best?.value).toBe(bestValue);
    expect(result.maxValue).toBe(bestValue);
    expect(result.medianValue).not.toBeNull();
    expect(result.plateauPct).toBeGreaterThanOrEqual(0);
    expect(result.plateauPct).toBeLessThanOrEqual(100);
  });

  it("en drawdown el mejor es el menor, no el mayor", () => {
    const result = computeSensitivity(
      alwaysLong(),
      candles,
      [axes[0], axes[1]],
      "maxDrawdown",
    );

    const minDrawdown = Math.min(
      ...result.cells.map((cell) => cell.value ?? Infinity),
    );

    expect(result.best?.value).toBe(minDrawdown);
    expect(result.best?.score).toBe(-minDrawdown);
    expect(result.minValue).toBe(minDrawdown);
  });

  it("es determinista", () => {
    const first = computeSensitivity(
      alwaysLong(),
      candles,
      [axes[0], axes[1]],
      "sharpe",
    );
    const second = computeSensitivity(
      alwaysLong(),
      candles,
      [axes[0], axes[1]],
      "sharpe",
    );

    expect(first).toEqual(second);
  });

  it("marca las celdas sin operaciones como inactivas", () => {
    const result = computeSensitivity(
      alwaysLong(1e9),
      candles,
      [axes[0], axes[1]],
      "netProfit",
    );

    expect(result.activeCells).toBe(0);
    expect(result.profitableCells).toBe(0);
    expect(result.best).toBeNull();
    expect(result.medianValue).toBeNull();
    expect(result.cells.every((cell) => cell.value === null)).toBe(true);
    expect(result.cells.every((cell) => cell.score === null)).toBe(true);
  });
});

describe("sensitivityAxes", () => {
  it("exige dos ejes", () => {
    expect(sensitivityAxes([axes[0]])).toBeNull();
  });

  it("rechaza ejes con más de 12 valores", () => {
    const wide = {
      key: "stopLossPct",
      values: Array.from({ length: 13 }, (_, index) => index + 1),
    };

    expect(sensitivityAxes([wide, axes[1]])).toBeNull();
  });

  it("acepta dos ejes dentro del límite", () => {
    expect(sensitivityAxes([axes[0], axes[1]])).toEqual([
      axes[0],
      axes[1],
    ]);
  });
});
