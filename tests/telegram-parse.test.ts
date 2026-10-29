import { describe, expect, it } from "vitest";
import { parseAiSignal, parseSignalText } from "@/lib/telegram/parse";

describe("lectura de señales", () => {
  it("entiende el formato clásico de compra", () => {
    const parsed = parseSignalText("BUY XAUUSD @ 2345.10 SL 2338 TP 2360");
    expect(parsed.action).toBe("open");
    expect(parsed.side).toBe("buy");
    expect(parsed.symbol).toBe("XAUUSD");
    expect(parsed.entry).toBe(2345.1);
    expect(parsed.sl).toBe(2338);
    expect(parsed.tp).toBe(2360);
    expect(parsed.confidence).toBeGreaterThanOrEqual(0.9);
  });

  it("entiende una venta en español", () => {
    const parsed = parseSignalText(
      "Vender EURUSD en 1.0850, stop 1.0880, objetivo 1.0800",
    );
    expect(parsed.action).toBe("open");
    expect(parsed.side).toBe("sell");
    expect(parsed.symbol).toBe("EURUSD");
    expect(parsed.entry).toBeCloseTo(1.085);
    expect(parsed.sl).toBeCloseTo(1.088);
    expect(parsed.tp).toBeCloseTo(1.08);
  });

  it("traduce oro y plata a sus tickers", () => {
    expect(parseSignalText("comprar oro ahora").symbol).toBe("XAUUSD");
    expect(parseSignalText("vender plata").symbol).toBe("XAGUSD");
  });

  it("entiende largo y corto", () => {
    const largo = parseSignalText("ponme largo en oro");
    expect(largo.side).toBe("buy");
    expect(largo.symbol).toBe("XAUUSD");

    const corto = parseSignalText("corto en EURUSD");
    expect(corto.side).toBe("sell");
    expect(corto.symbol).toBe("EURUSD");
  });

  it("reconoce una orden de cierre", () => {
    const parsed = parseSignalText("cerrar oro");
    expect(parsed.action).toBe("close");
    expect(parsed.symbol).toBe("XAUUSD");
    expect(parsed.confidence).toBeGreaterThan(0.9);
  });

  it("reconoce cerrar todo", () => {
    const parsed = parseSignalText("Cerramos todo");
    expect(parsed.action).toBe("close");
    expect(parsed.symbol).toBe("");
  });

  it("no convierte una charla en una orden", () => {
    const parsed = parseSignalText("Buenos días a todos, hoy hay volatilidad");
    expect(parsed.action).toBe("none");
    expect(parsed.reason).toContain("símbolo");
  });

  it("rechaza un stop en el lado incorrecto", () => {
    const parsed = parseSignalText("BUY EURUSD @ 1.1000 SL 1.1100 TP 1.1200");
    expect(parsed.action).toBe("open");
    expect(parsed.reason).toContain("stop");
    expect(parsed.confidence).toBeLessThanOrEqual(0.4);
  });

  it("normaliza la respuesta de la IA y valida los precios", () => {
    const parsed = parseAiSignal({
      action: "open",
      symbol: "xauusd",
      side: "sell",
      entry: 2400,
      sl: 2410,
      tp: 2380,
      confidence: 0.9,
      reason: "venta en resistencia",
    });
    expect(parsed).not.toBeNull();
    expect(parsed?.symbol).toBe("XAUUSD");
    expect(parsed?.side).toBe("sell");
  });

  it("descarta respuestas de IA sin símbolo o lado", () => {
    expect(
      parseAiSignal({ action: "open", symbol: "", side: "buy", confidence: 0.9 }),
    ).toBeNull();
    expect(
      parseAiSignal({ action: "open", symbol: "EURUSD", side: "", confidence: 0.9 }),
    ).toBeNull();
  });
});
