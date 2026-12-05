import { describe, expect, it } from "vitest";
import {
  CRYPTO_SYMBOLS,
  FOREX_SYMBOLS,
  displaySymbol,
} from "@/lib/market/symbols";

describe("nombres visibles de símbolos", () => {
  it("quita la T final de los pares USDT", () => {
    expect(displaySymbol("BTCUSDT")).toBe("BTCUSD");
    expect(displaySymbol("ETHUSDT")).toBe("ETHUSD");
    expect(displaySymbol("DOGEUSDT")).toBe("DOGEUSD");
  });

  it("deja intactos los símbolos que no son USDT", () => {
    expect(displaySymbol("EURUSD")).toBe("EURUSD");
    expect(displaySymbol("XAUUSD")).toBe("XAUUSD");
    expect(displaySymbol("NAS100")).toBe("NAS100");
  });

  it("todos los símbolos de cripto del laboratorio acaban en USD", () => {
    for (const symbol of CRYPTO_SYMBOLS) {
      expect(displaySymbol(symbol)).toBe(symbol.slice(0, -1));
      expect(displaySymbol(symbol).endsWith("USD")).toBe(true);
    }
    for (const symbol of FOREX_SYMBOLS) {
      expect(displaySymbol(symbol)).toBe(symbol);
    }
  });
});
