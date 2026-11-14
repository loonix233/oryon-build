import type { Candle, Market, Timeframe } from "@/lib/market/types";
import {
  ProviderError,
  fetchJson,
  type CandleProvider,
  type CandleRequest,
} from "@/lib/market/providers/types";

/**
 * Kraken: velas públicas sin clave.
 * Documentación: GET /0/public/OHLC
 *
 * Alternativa a Binance cuando el servidor recibe un 451. Kraken devuelve como
 * máximo 720 velas por petición; es suficiente como último recurso antes de
 * usar datos sintéticos.
 */

const INTERVALS: Record<Timeframe, number> = {
  "1m": 1,
  "5m": 5,
  "15m": 15,
  "1h": 60,
  "4h": 240,
  "1d": 1_440,
};

const QUOTES = ["USDT", "USDC", "FDUSD", "BUSD", "USD", "EUR", "BTC", "ETH"];

export function toKrakenPairCandidates(symbol: string): string[] {
  const normalized = symbol.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const quote = QUOTES.find(
    (item) => normalized.endsWith(item) && normalized.length > item.length,
  );
  const base = quote ? normalized.slice(0, -quote.length) : normalized;
  const normalizedQuote =
    quote === "USDC" || quote === "FDUSD" ? "USD" : quote || "USD";
  const krakenBase = base === "BTC" ? "XBT" : base;

  return [
    ...new Set([
      `${krakenBase}${normalizedQuote}`,
      `${base}${normalizedQuote}`,
      `${krakenBase}USD`,
      `${base}USD`,
    ]),
  ];
}

type KrakenRow = [
  number,
  string,
  string,
  string,
  string,
  string,
  string,
  number,
];

interface KrakenOhlc {
  error: string[];
  result: Record<string, KrakenRow[] | number>;
}

export const krakenProvider: CandleProvider = {
  id: "kraken",
  label: "Kraken",
  supports: (market: Market) => market === "crypto",

  async fetch({ symbol, timeframe, bars }: CandleRequest): Promise<Candle[]> {
    const interval = INTERVALS[timeframe];
    const wanted = Math.min(Math.max(bars, 50), 720);
    const errors: string[] = [];

    for (const pair of toKrakenPairCandidates(symbol)) {
      const params = new URLSearchParams({
        pair,
        interval: String(interval),
      });

      let payload: KrakenOhlc;
      try {
        payload = await fetchJson<KrakenOhlc>(
          `https://api.kraken.com/0/public/OHLC?${params.toString()}`,
        );
      } catch (error) {
        errors.push(
          `${pair}: ${error instanceof Error ? error.message : "error de red"}`,
        );
        continue;
      }

      if (payload.error?.length) {
        errors.push(`${pair}: ${payload.error[0]}`);
        continue;
      }

      const rows = Object.entries(payload.result ?? {}).find(
        ([key]) => key !== "last",
      )?.[1];

      if (!Array.isArray(rows) || rows.length === 0) {
        errors.push(`${pair}: sin velas`);
        continue;
      }

      const now = Date.now();
      const candles: Candle[] = rows
        .map((row) => ({
          time: Number(row[0]) * 1000,
          open: Number(row[1]),
          high: Number(row[2]),
          low: Number(row[3]),
          close: Number(row[4]),
          volume: Number(row[6]),
        }))
        .filter(
          (candle) =>
            Number.isFinite(candle.time) &&
            Number.isFinite(candle.open) &&
            Number.isFinite(candle.close) &&
            candle.close > 0 &&
            candle.time + interval * 60_000 <= now,
        )
        .sort((a, b) => a.time - b.time);

      if (candles.length > 0) {
        return candles.slice(-wanted);
      }
    }

    throw new ProviderError(
      `Kraken no devolvió velas para ${symbol} (${errors.join("; ")}).`,
    );
  },
};
