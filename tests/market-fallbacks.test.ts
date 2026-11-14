import { afterEach, describe, expect, it, vi } from "vitest";
import {
  coinbaseProvider,
  toCoinbaseProduct,
} from "@/lib/market/providers/coinbase";
import {
  krakenProvider,
  toKrakenPairCandidates,
} from "@/lib/market/providers/kraken";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("proveedores alternativos de cripto", () => {
  it("traduce símbolos al producto de Coinbase", () => {
    expect(toCoinbaseProduct("BTCUSDT")).toBe("BTC-USD");
    expect(toCoinbaseProduct("ETHUSD")).toBe("ETH-USD");
    expect(toCoinbaseProduct("SOLUSDC")).toBe("SOL-USD");
    expect(toCoinbaseProduct("ETH-EUR")).toBe("ETH-EUR");
    expect(toCoinbaseProduct("DOGEUSDT")).toBe("DOGE-USD");
  });

  it("traduce símbolos a pares de Kraken", () => {
    expect(toKrakenPairCandidates("BTCUSDT")).toEqual([
      "XBTUSDT",
      "BTCUSDT",
      "XBTUSD",
      "BTCUSD",
    ]);
    expect(toKrakenPairCandidates("ETHUSD")[0]).toBe("ETHUSD");
    expect(toKrakenPairCandidates("SOLUSDT")[0]).toBe("SOLUSDT");
  });

  it("pagina velas de Coinbase y las devuelve en orden", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-14T12:00:00Z"));

    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = new URL(String(input));
        calls.push(url.toString());
        const start = Math.floor(
          new Date(url.searchParams.get("start")!).getTime() / 1000,
        );
        const end = Math.floor(
          new Date(url.searchParams.get("end")!).getTime() / 1000,
        );
        const rows: number[][] = [];
        for (let time = start; time <= end; time += 3600) {
          rows.push([time, 100, 110, 90, 105, 10]);
        }
        rows.reverse();
        return new Response(JSON.stringify(rows), { status: 200 });
      }),
    );

    const candles = await coinbaseProvider.fetch({
      symbol: "BTCUSDT",
      market: "crypto",
      timeframe: "1h",
      bars: 350,
    });

    expect(calls.length).toBeGreaterThanOrEqual(2);
    expect(candles.length).toBeGreaterThanOrEqual(340);
    expect(candles[0].time).toBeLessThan(candles[candles.length - 1].time);
    expect(candles.every((candle) => candle.close > 0)).toBe(true);
  });

  it("convierte las velas de Kraken y descarta la vela en curso", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-14T12:00:00Z"));
    const now = Math.floor(Date.now() / 1000);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        const rows = Array.from({ length: 721 }, (_, index) => {
          const time = now - (720 - index) * 3600;
          return [time, "100", "110", "90", "105", "102", "42", 10];
        });
        return new Response(
          JSON.stringify({
            error: [],
            result: { XXBTZUSD: rows, last: now },
          }),
          { status: 200 },
        );
      }),
    );

    const candles = await krakenProvider.fetch({
      symbol: "BTCUSDT",
      market: "crypto",
      timeframe: "1h",
      bars: 1_500,
    });

    expect(candles.length).toBe(720);
    expect(candles[0].open).toBe(100);
    expect(candles[0].volume).toBe(42);
    expect(candles[candles.length - 1].time).toBeLessThan(now * 1000);
  });
});
