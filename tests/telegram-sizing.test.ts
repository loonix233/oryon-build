import { describe, expect, it } from "vitest";
import { lotsForMoney, roundVolume, sizingFromSettings } from "@/lib/telegram/ingest";

/**
 * Tamaño manual de las operaciones de Telegram: lotes exactos o dinero a
 * arriesgar. El bróker rechaza volúmenes que no son múltiplo de su paso, así
 * que estos cálculos son los que evitan el «Invalid volume».
 */
describe("tamaño de operación en Telegram", () => {
  it("redondea a la baja al paso del bróker", () => {
    expect(roundVolume(0.034, 0.01)).toBe(0.03);
    expect(roundVolume(0.99, 0.01)).toBe(0.99);
    expect(roundVolume(1.29, 0.1)).toBe(1.2);
    expect(roundVolume(3.7, 1)).toBe(3);
  });

  it("nunca devuelve un volumen negativo ni cero disfrazado", () => {
    expect(roundVolume(0, 0.01)).toBe(0);
    expect(roundVolume(-2, 0.01)).toBe(0);
    expect(roundVolume(Number.NaN, 0.01)).toBe(0);
  });

  it("convierte un importe arriesgado en lotes con la distancia al stop", () => {
    // EURUSD: 0.0020 de distancia y contrato de 100 000 → 200 USD por lote.
    expect(lotsForMoney(100, 0.002, 100_000, 0.01)).toBe(0.5);
    expect(lotsForMoney(500, 0.002, 100_000, 0.01)).toBe(2.5);
    // Paso de 0.1 en un índice: se ajusta hacia abajo.
    expect(lotsForMoney(500, 5, 10, 0.1)).toBe(10);
    // Importes pequeños que no llegan al lote mínimo dan 0 (luego se sube a
    // volume_min del símbolo antes de enviar).
    expect(lotsForMoney(10, 1, 100_000, 0.01)).toBe(0);
  });

  it("sin stop o sin contrato no inventa un volumen", () => {
    expect(lotsForMoney(50, 0, 100_000, 0.01)).toBe(0);
    expect(lotsForMoney(50, 10, 0, 0.01)).toBe(0);
    expect(lotsForMoney(0, 10, 100_000, 0.01)).toBe(0);
  });

  it("traduce el tamaño guardado en los ajustes", () => {
    expect(sizingFromSettings({ autoExecuteSizeMode: "risk" })).toBeNull();
    expect(
      sizingFromSettings({ autoExecuteSizeMode: "lots", autoExecuteLots: 0.25 }),
    ).toEqual({ mode: "lots", lots: 0.25 });
    expect(
      sizingFromSettings({ autoExecuteSizeMode: "money", autoExecuteMoney: 120 }),
    ).toEqual({ mode: "money", money: 120 });
    // Valores imposibles caen al riesgo porcentual en vez de enviar basura.
    expect(
      sizingFromSettings({ autoExecuteSizeMode: "lots", autoExecuteLots: 0 }),
    ).toBeNull();
    expect(
      sizingFromSettings({ autoExecuteSizeMode: "money", autoExecuteMoney: -5 }),
    ).toBeNull();
    expect(sizingFromSettings({})).toBeNull();
  });
});
