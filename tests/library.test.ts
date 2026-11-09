import { describe, expect, it } from "vitest";
import { DEMO_PRESETS } from "@/lib/demo/backtest";
import {
  derivedTags,
  mergeTags,
  parseTagsInput,
  strategyScore,
} from "@/lib/library/strategies";
import { emaCrossStrategy, rsiMeanReversionStrategy } from "@/lib/strategy/presets";
import { validateStrategy } from "@/lib/strategy/schema";

describe("biblioteca pública", () => {
  it("normaliza etiquetas escritas por el autor", () => {
    expect(parseTagsInput(" Tendencia, RSI ,, cripto ").sort()).toEqual([
      "cripto",
      "rsi",
      "tendencia",
    ]);
    expect(parseTagsInput(["Scalping", "scalping", "  "])).toEqual([
      "scalping",
    ]);
  });

  it("deriva etiquetas de mercado, temporalidad e indicadores", () => {
    const tags = derivedTags(emaCrossStrategy);
    expect(tags).toContain("cripto");
    expect(tags).toContain("1h");
    expect(tags).toContain("tendencia");
    expect(tags).toContain("ambos");
    expect(tags).toContain("stop");
    expect(tags).toContain("objetivo");
  });

  it("mezcla etiquetas guardadas, manuales y derivadas sin duplicar", () => {
    const tags = mergeTags("rsi, manual", rsiMeanReversionStrategy, [
      "manual",
      "swing",
    ]);
    expect(tags).toContain("rsi");
    expect(tags).toContain("manual");
    expect(tags).toContain("swing");
    expect(tags.filter((tag) => tag === "manual")).toHaveLength(1);
    expect(tags.length).toBeLessThanOrEqual(12);
  });

  it("ordena mejor un retorno alto con drawdown bajo y muestra suficiente", () => {
    const good = strategyScore({
      netProfitPct: 30,
      maxDrawdownPct: 10,
      totalTrades: 60,
      sharpe: 1.2,
    });
    const weak = strategyScore({
      netProfitPct: 30,
      maxDrawdownPct: 30,
      totalTrades: 5,
      sharpe: 0.2,
    });
    const noTrades = strategyScore({
      netProfitPct: 100,
      maxDrawdownPct: 1,
      totalTrades: 0,
      sharpe: 3,
    });

    expect(good).toBeGreaterThan(weak);
    expect(noTrades).toBe(0);
  });

  it("los presets de la demo son válidos y tienen claves únicas", () => {
    expect(DEMO_PRESETS.length).toBeGreaterThanOrEqual(2);
    const keys = new Set(DEMO_PRESETS.map((preset) => preset.key));
    expect(keys.size).toBe(DEMO_PRESETS.length);
    for (const preset of DEMO_PRESETS) {
      expect(validateStrategy(preset.strategy).ok).toBe(true);
    }
  });
});
