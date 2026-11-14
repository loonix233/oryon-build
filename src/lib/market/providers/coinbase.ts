import type { Candle, Market, Timeframe } from "@/lib/market/types";
import {
  ProviderError,
  fetchJson,
  resample,
  type CandleProvider,
  type CandleRequest,
} from "@/lib/market/providers/types";

/**
 * Coinbase Exchange: velas públicas sin clave.
 * Documentación: GET /products/{product-id}/candles
 *
 * Se usa como alternativa a Binance cuando el servidor recibe un 451 (por
 * ejemplo, Vercel en EE. UU.). Devuelve como máximo 300 velas por petición, así
 * que se pagina por ventanas.
 */

const GRANULARITY: Record<Timeframe, number> = {
  "1m": 60,
  "5m": 300,
  "15m": 900,
  "1h": 3600,
  "4h": 3600,
  "1d": 86_400,
};

const QUOTES = ["USDT", "USDC", "FDUSD", "BUSD", "USD", "EUR", "GBP"];

/** BTCUSDT -> BTC-USD; ETH-USD se mantiene. */
export function toCoinbaseProduct(symbol: string): string {
  const normalized = symbol.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const quote = QUOTES.find(
    (item) => normalized.endsWith(item) && normalized.length > item.length,
  );

  if (!quote) return `${normalized}-USD`;

  const base = normalized.slice(0, -quote.length);
  const normalizedQuote =
    quote === "USDT" || quote === "USDC" || quote === "FDUSD" || quote === "BUSD"
      ? "USD"
      : quote;

  return `${base}-${normalizedQuote}`;
}

type CoinbaseRow = [number, number, number, number, number, number];

function iso(seconds: number): string {
  return new Date(seconds * 1000).toISOString();
}

export const coinbaseProvider: CandleProvider = {
  id: "coinbase",
  label: "Coinbase",
  supports: (market: Market) => market === "crypto",

  async fetch({ symbol, timeframe, bars }: CandleRequest): Promise<Candle[]> {
    const product = toCoinbaseProduct(symbol);
    const granularity = GRANULARITY[timeframe];
    const factor = timeframe === "4h" ? 4 : 1;
    const wantedNative = Math.min(Math.max(bars, 50) * factor, 3_000);
    const now = Math.floor(Date.now() / 1000);

    // Alinea el inicio para que las velas de 4h y 1d empiecen en un borde.
    const alignment = timeframe === "4h" ? 14_400 : granularity;
    let cursor =
      Math.floor((now - wantedNative * granularity) / alignment) * alignment;

    const collected: Candle[] = [];
    let requests = 0;

    while (collected.length < wantedNative && requests < 12) {
      const end = Math.min(cursor + 299 * granularity, now);
      if (end <= cursor) break;

      const params = new URLSearchParams({
        granularity: String(granularity),
        start: iso(cursor),
        end: iso(end),
      });

      const rows = await fetchJson<CoinbaseRow[]>(
        `https://api.exchange.coinbase.com/products/${encodeURIComponent(
          product,
        )}/candles?${params.toString()}`,
      );

      if (!Array.isArray(rows) || rows.length === 0) break;

      for (const row of rows) {
        if (!Array.isArray(row) || row.length < 6) continue;
        const candle: Candle = {
          time: Number(row[0]) * 1000,
          low: Number(row[1]),
          high: Number(row[2]),
          open: Number(row[3]),
          close: Number(row[4]),
          volume: Number(row[5]),
        };
        if (
          Number.isFinite(candle.time) &&
          Number.isFinite(candle.open) &&
          Number.isFinite(candle.close) &&
          candle.close > 0
        ) {
          collected.push(candle);
        }
      }

      requests += 1;
      if (end >= now) break;
      cursor = end + granularity;
    }

    const unique = new Map<number, Candle>();
    for (const candle of collected) unique.set(candle.time, candle);
    let candles = [...unique.values()].sort((a, b) => a.time - b.time);

    // Descarta la vela en curso: todavía no tiene cierre.
    candles = candles.filter(
      (candle) => candle.time + granularity * 1_000 <= Date.now(),
    );

    if (timeframe === "4h") candles = resample(candles, 4);

    if (candles.length === 0) {
      throw new ProviderError(
        `Coinbase no devolvió velas para ${product} (${timeframe}).`,
      );
    }

    return candles.slice(-Math.max(bars, 50));
  },
};
