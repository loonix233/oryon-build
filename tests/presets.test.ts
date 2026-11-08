import { describe, expect, it } from "vitest";
import { runBacktest } from "@/lib/backtest/engine";
import { generateCandles } from "@/lib/market/synthetic";
import { strategyPresets } from "@/lib/strategy/presets";
import { validateStrategy } from "@/lib/strategy/schema";

describe("strategyPresets", () => {
  it("tiene nombres únicos y todos validan contra el esquema", () => {
    const names = strategyPresets.map((preset) => preset.name);
    expect(new Set(names).size).toBe(names.length);

    for (const preset of strategyPresets) {
      const result = validateStrategy(preset);
      expect(
        result.ok,
        result.ok ? "" : `${preset.name}: ${result.errors.join(", ")}`,
      ).toBe(true);
    }
  });

  it("todos los presets completan un backtest", () => {
    for (const preset of strategyPresets) {
      const candles = generateCandles({
        symbol: preset.symbol,
        market: preset.market,
        timeframe: preset.timeframe,
        bars: 1200,
      });

      const result = runBacktest(preset, candles);

      expect(Number.isFinite(result.finalEquity), preset.name).toBe(true);
      expect(result.equityCurve).toHaveLength(candles.length);
    }
  });
});
