/**
 * Cotizaciones para el dashboard.
 *
 * Se ejecuta en el servidor: Yahoo Finance no permite CORS desde el navegador
 * y Binance puede estar bloqueado por la red del usuario. El cliente pide las
 * cotizaciones a `/api/dashboard/quotes`.
 */

import type { Market } from "@/lib/market/types";
import { toBinanceSymbol, toYahooSymbol } from "@/lib/dashboard/symbols";

export interface Quote {
  symbol: string;
  market: Market;
  bid: number;
  ask: number;
  last: number;
  time: number;
  change24h?: number;
  volume24h?: number;
}

const CACHE_TTL_MS = 4000;
const quoteCache = new Map<string, { quote: Quote; expires: number }>();

async function fetchYahooQuote(
  symbol: string,
): Promise<Quote | null> {
  const yahooSymbol = toYahooSymbol(symbol);
  try {
    const response = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
        yahooSymbol,
      )}?interval=1m&range=1d`,
      {
        cache: "no-store",
        headers: { "User-Agent": "Mozilla/5.0" },
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!response.ok) return null;

    const data = (await response.json()) as {
      chart?: {
        result?: Array<{
          meta?: {
            regularMarketPrice?: number;
            previousClose?: number;
            regularMarketChangePercent?: number;
            regularMarketVolume?: number;
          };
        }>;
      };
    };
    const meta = data.chart?.result?.[0]?.meta;
    const last = meta?.regularMarketPrice ?? meta?.previousClose;
    if (typeof last !== "number" || !Number.isFinite(last)) return null;

    return {
      symbol,
      market: "forex",
      bid: last,
      ask: last,
      last,
      time: Date.now(),
      change24h: meta?.regularMarketChangePercent ?? 0,
      volume24h: meta?.regularMarketVolume ?? 0,
    };
  } catch {
    return null;
  }
}

async function fetchBinanceQuote(
  symbol: string,
): Promise<Quote | null> {
  const binanceSymbol = toBinanceSymbol(symbol);
  try {
    const response = await fetch(
      `https://api.binance.com/api/v3/ticker/24hr?symbol=${encodeURIComponent(
        binanceSymbol,
      )}`,
      { cache: "no-store", signal: AbortSignal.timeout(8000) },
    );
    if (!response.ok) return null;

    const data = (await response.json()) as {
      lastPrice?: string;
      priceChangePercent?: string;
      volume?: string;
    };
    const last = Number(data.lastPrice);
    if (!Number.isFinite(last)) return null;

    return {
      symbol,
      market: "crypto",
      bid: last,
      ask: last,
      last,
      time: Date.now(),
      change24h: Number(data.priceChangePercent) || 0,
      volume24h: Number(data.volume) || 0,
    };
  } catch {
    return null;
  }
}

export async function getQuotes(
  pairs: Array<{ symbol: string; market: Market }>,
): Promise<Quote[]> {
  const unique = new Map<string, Market>();
  for (const pair of pairs) {
    if (pair.symbol) unique.set(pair.symbol.toUpperCase(), pair.market);
  }

  const now = Date.now();
  const stale: Array<{ symbol: string; market: Market }> = [];
  const quotes: Quote[] = [];

  for (const [symbol, market] of unique.entries()) {
    const cached = quoteCache.get(symbol);
    if (cached && cached.expires > now) {
      quotes.push(cached.quote);
    } else {
      stale.push({ symbol, market });
    }
  }

  const fetched = await Promise.all(
    stale.map(({ symbol, market }) =>
      market === "crypto"
        ? fetchBinanceQuote(symbol)
        : fetchYahooQuote(symbol),
    ),
  );

  for (const quote of fetched) {
    if (!quote) continue;
    quoteCache.set(quote.symbol, {
      quote,
      expires: now + CACHE_TTL_MS,
    });
    quotes.push(quote);
  }

  return quotes;
}
