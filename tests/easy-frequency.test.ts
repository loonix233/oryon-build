import { describe, expect, it } from "vitest";
import { applyEasyFrequency } from "@/lib/strategy/easy-frequency";
import { emaCrossStrategy } from "@/lib/strategy/presets";
import { validateStrategy } from "@/lib/strategy/schema";

describe("perfil de alta frecuencia del modo Fácil", () => {
  it("deja la estrategia intacta en modo equilibrado", () => {
    expect(applyEasyFrequency(emaCrossStrategy, "balanced")).toBe(emaCrossStrategy);
  });

  it("genera entradas más frecuentes y sigue siendo válida", () => {
    const tuned = applyEasyFrequency(emaCrossStrategy, "max");
    const validation = validateStrategy(tuned);
    expect(validation.ok).toBe(true);
    if (!validation.ok) return;

    expect(tuned.indicators.map((item) => item.kind)).toEqual(["ema", "rsi"]);
    expect(tuned.indicators[0]).toMatchObject({ id: "ema_200", period: 200 });
    expect(tuned.indicators[1]).toMatchObject({ id: "rsi_entry", period: 24 });

    expect(tuned.entry.long?.conditions).toMatchObject([
      { op: "gt", right: { type: "indicator", indicatorId: "ema_200" } },
      { op: "crossAbove", right: { type: "constant", value: 47 } },
    ]);
    expect(tuned.entry.short?.conditions).toMatchObject([
      { op: "lt", right: { type: "indicator", indicatorId: "ema_200" } },
      { op: "crossBelow", right: { type: "constant", value: 53 } },
    ]);
    expect(tuned.risk).toMatchObject({
      stopLossMode: "percent",
      stopLossPct: 1,
      takeProfitMode: "percent",
      takeProfitPct: 1,
      maxBarsInTrade: 24,
      trailingMode: "none",
    });
  });
});
