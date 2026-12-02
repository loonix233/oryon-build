import { describe, expect, it } from "vitest";
import { autoTakeProfitPrice } from "@/lib/telegram/take-profit";

const settings = { autoTakeProfitEnabled: true, autoTakeProfitRr: 1.5 };

describe("take profit automático de señales", () => {
  it("en largo coloca el objetivo a 1,5 veces el riesgo", () => {
    expect(
      autoTakeProfitPrice({ side: "buy", sl: 99, tp: null }, settings, 100),
    ).toBeCloseTo(101.5);
  });

  it("en corto coloca el objetivo a 1,5 veces el riesgo", () => {
    expect(
      autoTakeProfitPrice({ side: "sell", sl: 101, tp: null }, settings, 100),
    ).toBeCloseTo(98.5);
  });

  it("no toca una señal que ya trae take profit", () => {
    expect(
      autoTakeProfitPrice({ side: "buy", sl: 99, tp: 106 }, settings, 100),
    ).toBeNull();
  });

  it("no inventa un objetivo si la señal no trae stop", () => {
    expect(
      autoTakeProfitPrice({ side: "buy", sl: null, tp: null }, settings, 100),
    ).toBeNull();
  });

  it("respeta el interruptor apagado", () => {
    expect(
      autoTakeProfitPrice(
        { side: "buy", sl: 99, tp: null },
        { ...settings, autoTakeProfitEnabled: false },
        100,
      ),
    ).toBeNull();
  });

  it("limita el multiplicador a un rango razonable", () => {
    expect(
      autoTakeProfitPrice(
        { side: "buy", sl: 99, tp: null },
        { ...settings, autoTakeProfitRr: 0 },
        100,
      ),
    ).toBeCloseTo(100.1);
  });
});
