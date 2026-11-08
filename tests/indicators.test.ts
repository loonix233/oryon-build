import { describe, expect, it } from "vitest";
import { computeIndicator } from "@/lib/backtest/indicators";
import { runBacktest } from "@/lib/backtest/engine";
import { generateCandles } from "@/lib/market/synthetic";
import { INDICATOR_META, indicatorLabel } from "@/lib/strategy/indicator-meta";
import { indicatorKinds, validateStrategy } from "@/lib/strategy/schema";
import type { IndicatorSpec, Strategy } from "@/lib/strategy/schema";

const candles = generateCandles({
  symbol: "BTCUSD",
  market: "crypto",
  timeframe: "1h",
  bars: 600,
});

function specFor(kind: IndicatorSpec["kind"]): IndicatorSpec {
  const meta = INDICATOR_META[kind];
  const spec: IndicatorSpec = {
    id: "prueba",
    kind,
    period: meta.defaultPeriod,
    source: "close",
  };
  if (meta.defaultPeriod2 !== undefined) spec.period2 = meta.defaultPeriod2;
  if (meta.defaultPeriod3 !== undefined) spec.period3 = meta.defaultPeriod3;
  if (meta.defaultMultiplier !== undefined) {
    spec.multiplier = meta.defaultMultiplier;
  }
  return spec;
}

describe("catálogo de indicadores", () => {
  it("todos los kinds tienen metadatos y etiqueta", () => {
    for (const kind of indicatorKinds) {
      const meta = INDICATOR_META[kind];
      expect(meta.kind, kind).toBe(kind);
      expect(meta.label.length, kind).toBeGreaterThan(0);
      expect(indicatorLabel(specFor(kind))).toContain(meta.label);
    }
  });

  it("todos calculan una serie alineada con las velas y sin NaN", () => {
    for (const kind of indicatorKinds) {
      const series = computeIndicator(candles, specFor(kind));
      expect(series, kind).toHaveLength(candles.length);

      const values = series.filter((value): value is number => value !== null);
      expect(values.length, kind).toBeGreaterThan(0);
      for (const value of values) {
        expect(Number.isFinite(value), kind).toBe(true);
      }
    }
  });

  it("valida una estrategia con varios indicadores nuevos", () => {
    const strategy: Strategy = {
      schemaVersion: 1,
      name: "Prueba de indicadores",
      description: "",
      market: "crypto",
      symbol: "BTCUSD",
      timeframe: "1h",
      direction: "long",
      reverseOnOpposite: false,
      indicators: [
        { id: "macd_12_26_9", kind: "macd", period: 12, period2: 26, period3: 9, source: "close" },
        { id: "bb_sup_20", kind: "bollingerUpper", period: 20, multiplier: 2, source: "close" },
        { id: "adx_14", kind: "adx", period: 14, source: "close" },
      ],
      entry: {
        long: {
          mode: "all",
          conditions: [
            {
              left: { type: "price", field: "close" },
              op: "gt",
              right: { type: "indicator", indicatorId: "bb_sup_20" },
            },
            {
              left: { type: "indicator", indicatorId: "adx_14" },
              op: "gt",
              right: { type: "constant", value: 20 },
            },
          ],
        },
        short: null,
      },
      exit: { long: null, short: null },
      risk: {
        positionSizePct: 100,
        stopLossPct: 2,
        takeProfitPct: 4,
        maxBarsInTrade: null,
        stopLossMode: "percent",
        stopLossAtrPeriod: 14,
        stopLossAtrMultiple: 2,
        stopLossLookback: 10,
        stopLossBufferPct: 0.05,
        takeProfitMode: "percent",
        takeProfitAtrPeriod: 14,
        takeProfitAtrMultiple: 3,
        takeProfitLookback: 10,
        takeProfitBufferPct: 0.05,
        trailingMode: "none",
        trailingPct: 1,
        trailingAtrPeriod: 14,
        trailingAtrMultiple: 1.5,
        trailingActivationPct: 0,
        trailingTakeProfitMode: "none",
        trailingTakeProfitPct: 2,
        trailingTakeProfitAtrPeriod: 14,
        trailingTakeProfitAtrMultiple: 3,
        trailingTakeProfitActivationPct: 0,
        breakevenEnabled: false,
        breakevenTriggerPct: 1,
        breakevenOffsetPct: 0.05,
      },
      costs: { spreadPct: 0.01, commissionPct: 0.02, slippagePct: 0.01 },
    };

    const validation = validateStrategy(strategy);
    expect(validation.ok, validation.ok ? "" : validation.errors.join(", ")).toBe(
      true,
    );

    const result = runBacktest(strategy, candles);
    expect(Number.isFinite(result.finalEquity)).toBe(true);
  });

  it("exporta a MQL5 los indicadores nativos y avisa de los que no lo son", async () => {
    const { exportToMql5 } = await import("@/lib/strategy/mql5");
    const { emaCrossStrategy } = await import("@/lib/strategy/presets");

    const native = exportToMql5({
      ...emaCrossStrategy,
      indicators: [
        ...emaCrossStrategy.indicators,
        { id: "macd_12_26_9", kind: "macd", period: 12, period2: 26, period3: 9, source: "close" },
        { id: "bb_inf_20", kind: "bollingerLower", period: 20, multiplier: 2, source: "close" },
      ],
    });

    expect(native.code).toContain("iMACD");
    expect(native.code).toContain("iBands");
    expect(native.code).toContain("CopyBuffer(h_macd_12_26_9, 0");
    expect(native.code).toContain("CopyBuffer(h_bb_inf_20, 2");

    const custom = exportToMql5({
      ...emaCrossStrategy,
      indicators: [
        ...emaCrossStrategy.indicators,
        { id: "kama_20", kind: "kama", period: 20, source: "close" },
      ],
    });

    expect(custom.warnings.join(" ")).toContain("kama_20");
  });
});
