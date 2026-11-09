import { describe, expect, it } from "vitest";
import { parseTradingViewAlert } from "@/lib/integrations/tradingview";

describe("webhook de TradingView", () => {
  it("parsea una alerta JSON", () => {
    const alert = parseTradingViewAlert(
      JSON.stringify({
        symbol: "EURUSD",
        side: "buy",
        price: 1.085,
        sl: 1.08,
        tp: 1.095,
      }),
    );
    expect(alert).toMatchObject({
      action: "open",
      side: "long",
      symbol: "EURUSD",
      entry: 1.085,
      sl: 1.08,
      tp: 1.095,
    });
  });

  it("parsea una alerta de texto", () => {
    const alert = parseTradingViewAlert(
      "SELL XAUUSD @ 2400.5 SL 2410 TP 2380",
    );
    expect(alert).toMatchObject({
      side: "short",
      symbol: "XAUUSD",
      entry: 2400.5,
      sl: 2410,
      tp: 2380,
    });
  });

  it("rechaza un cuerpo sin símbolo o dirección", () => {
    expect(parseTradingViewAlert("hola")).toBeNull();
  });
});
