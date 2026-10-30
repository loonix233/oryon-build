import { describe, expect, it } from "vitest";
import { runBacktest } from "@/lib/backtest/engine";
import type { Candle } from "@/lib/market/types";
import {
  DEFAULT_RISK,
  type Strategy,
} from "@/lib/strategy/schema";
import {
  atrAt,
  buildExitPlan,
  manageStop,
  swingLevel,
} from "@/lib/strategy/exits";

function candle(
  index: number,
  open: number,
  high: number,
  low: number,
  close: number,
): Candle {
  return {
    time: index * 60 * 60 * 1000,
    open,
    high,
    low,
    close,
    volume: 1,
  };
}

const flat = Array.from({ length: 30 }, (_, index) =>
  candle(index, 100, 101, 99, 100),
);

describe("ATR y swing", () => {
  it("calcula el ATR con el rango real de las velas", () => {
    expect(atrAt(flat, 20, 14)).toBeCloseTo(2, 8);
  });

  it("encuentra el mínimo y el máximo del swing", () => {
    const candles = [
      candle(0, 100, 102, 98, 100),
      candle(1, 100, 103, 97, 100),
      candle(2, 100, 104, 96, 100),
      candle(3, 100, 105, 95, 100),
      candle(4, 100, 106, 94, 100),
    ];

    expect(swingLevel(candles, 4, 4, "long")).toBe(95);
    expect(swingLevel(candles, 4, 4, "short")).toBe(105);
  });
});

describe("patrones de stop y objetivo", () => {
  it("mantiene el stop y el objetivo por porcentaje", () => {
    const plan = buildExitPlan({
      risk: { ...DEFAULT_RISK, stopLossMode: "percent", takeProfitMode: "percent" },
      side: "long",
      entry: 100,
      candles: flat,
      index: 20,
    });

    expect(plan.stopPrice).toBeCloseTo(98, 8);
    expect(plan.targetPrice).toBeCloseTo(104, 8);
  });

  it("coloca el stop a un múltiplo de ATR", () => {
    const plan = buildExitPlan({
      risk: {
        ...DEFAULT_RISK,
        stopLossMode: "atr",
        stopLossAtrPeriod: 14,
        stopLossAtrMultiple: 2,
        takeProfitMode: "atr",
        takeProfitAtrMultiple: 3,
      },
      side: "long",
      entry: 100,
      candles: flat,
      index: 20,
    });

    expect(plan.stopPrice).toBeCloseTo(96, 8);
    expect(plan.targetPrice).toBeCloseTo(106, 8);
  });

  it("coloca el stop detrás del swing y el objetivo delante", () => {
    const candles = [
      candle(0, 100, 101, 99, 100),
      candle(1, 100, 102, 98, 100),
      candle(2, 100, 103, 97, 100),
      candle(3, 100, 104, 96, 100),
      candle(4, 100, 105, 95, 100),
      candle(5, 100, 106, 94, 100),
    ];

    const plan = buildExitPlan({
      risk: {
        ...DEFAULT_RISK,
        stopLossMode: "swing",
        stopLossLookback: 5,
        stopLossBufferPct: 0,
        takeProfitMode: "swing",
        takeProfitLookback: 5,
        takeProfitBufferPct: 0,
      },
      side: "long",
      entry: 100,
      candles,
      index: 5,
    });

    expect(plan.stopPrice).toBeCloseTo(95, 8);
    expect(plan.targetPrice).toBeCloseTo(105, 8);
  });

  it("usa el porcentaje de reserva si el ATR aún no tiene historial", () => {
    const plan = buildExitPlan({
      risk: {
        ...DEFAULT_RISK,
        stopLossMode: "atr",
        stopLossAtrPeriod: 50,
        stopLossAtrMultiple: 2,
        takeProfitMode: "none",
      },
      side: "long",
      entry: 100,
      candles: flat.slice(0, 10),
      index: 5,
    });

    expect(plan.stopPrice).toBeCloseTo(98, 8);
    expect(plan.notes.length).toBeGreaterThan(0);
  });
});

describe("breakeven y trailing", () => {
  it("mueve el stop a la entrada al alcanzar el disparador", () => {
    const stop = manageStop({
      risk: {
        ...DEFAULT_RISK,
        trailingMode: "none",
        breakevenEnabled: true,
        breakevenTriggerPct: 1,
        breakevenOffsetPct: 0.1,
      },
      side: "long",
      entry: 100,
      bestPrice: 102,
      stopPrice: 98,
    });

    expect(stop).toBeCloseTo(100.1, 8);
  });

  it("arrastra el stop solo cuando el precio va a favor", () => {
    const risk = {
      ...DEFAULT_RISK,
      trailingMode: "percent" as const,
      trailingPct: 1,
    };

    expect(
      manageStop({
        risk,
        side: "long",
        entry: 100,
        bestPrice: 110,
        stopPrice: 98,
      }),
    ).toBeCloseTo(108.9, 8);

    expect(
      manageStop({
        risk,
        side: "long",
        entry: 100,
        bestPrice: 110,
        stopPrice: 109,
      }),
    ).toBeCloseTo(109, 8);
  });

  it("no arrastra el stop hacia atrás en un corto", () => {
    const stop = manageStop({
      risk: {
        ...DEFAULT_RISK,
        trailingMode: "atr",
        trailingAtrMultiple: 1,
      },
      side: "short",
      entry: 100,
      bestPrice: 90,
      stopPrice: 95,
      atr: 2,
    });

    expect(stop).toBeCloseTo(92, 8);
  });
});

describe("motor con trailing", () => {
  it("cierra en el stop arrastrado y no en el stop inicial", () => {
    const candles = [
      candle(0, 100, 101, 99, 100),
      candle(1, 100, 101, 99, 100),
      candle(2, 100, 111, 99, 110),
      candle(3, 110, 121, 109, 120),
      candle(4, 116, 116, 113, 115),
      candle(5, 110, 112, 108, 110),
    ];

    const strategy: Strategy = {
      schemaVersion: 1,
      name: "Trailing de prueba",
      description: "",
      market: "crypto",
      symbol: "BTCUSDT",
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
        stopLossMode: "none",
        takeProfitMode: "none",
        trailingMode: "percent",
        trailingPct: 5,
        trailingActivationPct: 0,
        breakevenEnabled: false,
      },
      costs: { spreadPct: 0, commissionPct: 0, slippagePct: 0 },
    };

    const result = runBacktest(strategy, candles);
    const first = result.trades[0];

    expect(first).toBeDefined();
    expect(first.exitReason).toBe("stop");
    expect(first.exitPrice).toBeCloseTo(114, 8);
    expect(first.pnl).toBeGreaterThan(0);
  });
});
