import { describe, expect, it } from "vitest";
import {
  clampCloseAtR,
  clampMaxOpenPositions,
  clampSizingValue,
  lotsForSizing,
  normalizeSizingMode,
  perOrderVolume,
} from "@/lib/live/sizing";
import { moneyTargetPrice, profitTargetPrice, riskTargetPrice } from "@/lib/live/targets";

const symbol = {
  contract_size: 100,
  volume_step: 0.01,
  volume_min: 0.01,
  volume_max: 100,
};

describe("lotsForSizing", () => {
  it("calcula por porcentaje del equity", () => {
    const lots = lotsForSizing(
      10_000,
      100,
      symbol,
      { mode: "equityPct", riskPct: 1, fixedAmount: 0, fixedLots: 0 },
    );
    // 1 % de 10.000 = 100 de nocional; 100 / (100 * 100) = 0,01 lotes
    expect(lots).toBe(0.01);
  });

  it("calcula por importe fijo", () => {
    const lots = lotsForSizing(
      10_000,
      100,
      symbol,
      { mode: "fixedAmount", riskPct: 0, fixedAmount: 200, fixedLots: 0 },
    );
    expect(lots).toBe(0.02);
  });

  it("usa los lotes fijos sin depender del equity", () => {
    const lots = lotsForSizing(
      0,
      100,
      symbol,
      { mode: "fixedLots", riskPct: 0, fixedAmount: 0, fixedLots: 0.5 },
    );
    expect(lots).toBe(0.5);
  });

  it("con distancia de stop, el porcentaje es riesgo real", () => {
    // Oro a 3.700: 1 % de 10.000 = 100 de riesgo; stop 37 × contrato 100 = 3.700 por lote → 0,02.
    expect(
      lotsForSizing(10_000, 3_700, symbol, {
        mode: "equityPct",
        riskPct: 1,
        fixedAmount: 0,
        fixedLots: 0,
      }, 37),
    ).toBe(0.02);
    expect(
      lotsForSizing(10_000, 3_700, symbol, {
        mode: "fixedAmount",
        riskPct: 0,
        fixedAmount: 100,
        fixedLots: 0,
      }, 37),
    ).toBe(0.02);
  });

  it("reparte el volumen entre varias operaciones", () => {
    expect(perOrderVolume(0.05, 2, "equityPct", symbol)).toBe(0.02);
    expect(perOrderVolume(0.02, 10, "equityPct", symbol)).toBe(0.01);
    expect(perOrderVolume(0.01, 10, "fixedLots", symbol)).toBe(0.01);
  });

  it("redondea al paso y respeta mínimo y máximo", () => {
    expect(
      lotsForSizing(10_000, 100, symbol, {
        mode: "fixedLots",
        riskPct: 0,
        fixedAmount: 0,
        fixedLots: 0.019,
      }),
    ).toBe(0.01);

    expect(
      lotsForSizing(10_000, 100, symbol, {
        mode: "fixedLots",
        riskPct: 0,
        fixedAmount: 0,
        fixedLots: 0.001,
      }),
    ).toBe(0);

    expect(
      lotsForSizing(10_000, 100, symbol, {
        mode: "fixedLots",
        riskPct: 0,
        fixedAmount: 0,
        fixedLots: 500,
      }),
    ).toBe(100);
  });
});

describe("objetivo por porcentaje de ganancia", () => {
  it("calcula largo y corto sobre la entrada", () => {
    expect(profitTargetPrice(100, "long", 1.2, 2)).toBe(101.2);
    expect(profitTargetPrice(100, "short", 1.2, 2)).toBe(98.8);
    expect(profitTargetPrice(3723.9, "long", 1.2, 2)).toBe(3768.59);
  });
});

describe("objetivo por multiplicador del riesgo", () => {
  it("coloca el TP exactamente a x veces el riesgo desde la entrada real", () => {
    expect(riskTargetPrice(43653.62, 43186.26, "long", 1.2, 2)).toBe(44214.45);
    expect(riskTargetPrice(100, 95, "long", 1.2, 2)).toBe(106);
    expect(riskTargetPrice(100, 105, "short", 1.2, 2)).toBe(94);
  });
});

describe("objetivo por beneficio en dinero de cada operación", () => {
  it("con 100 € y x1,2 gana 20 €; con x1,5 gana 50 €", () => {
    expect(moneyTargetPrice(43609.87, "long", 20, 0.02, 1, 2)).toBe(44609.87);
    expect(moneyTargetPrice(43609.87, "long", 50, 0.02, 1, 2)).toBe(46109.87);
  });

  it("calcula el mismo beneficio en corto", () => {
    expect(moneyTargetPrice(1000, "short", 10, 0.1, 1, 2)).toBe(900);
    expect(moneyTargetPrice(1000, "short", 50, 0.1, 1, 2)).toBe(500);
  });
});

describe("límites de configuración", () => {
  it("normaliza el modo de tamaño", () => {
    expect(normalizeSizingMode("fixedLots")).toBe("fixedLots");
    expect(normalizeSizingMode("otro")).toBe("equityPct");
  });

  it("limita posiciones simultáneas entre 1 y 50", () => {
    expect(clampMaxOpenPositions(0)).toBe(1);
    expect(clampMaxOpenPositions(999)).toBe(50);
    expect(clampMaxOpenPositions(7.9)).toBe(7);
  });

  it("limita el cierre en R entre 0 y 10", () => {
    expect(clampCloseAtR(-1)).toBe(0);
    expect(clampCloseAtR(1.567)).toBe(1.57);
    expect(clampCloseAtR(99)).toBe(10);
  });

  it("limita los valores de tamaño", () => {
    expect(clampSizingValue("equityPct", 0)).toBe(1);
    expect(clampSizingValue("equityPct", 99)).toBe(20);
    expect(clampSizingValue("fixedAmount", 0)).toBe(100);
    expect(clampSizingValue("fixedLots", 0)).toBe(0.01);
  });
});
