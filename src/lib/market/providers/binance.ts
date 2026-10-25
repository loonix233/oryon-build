import type { Candle, Market, Timeframe } from "@/lib/market/types";
import {
  ProviderError,
  fetchJson,
  type CandleProvider,
  type CandleRequest,
} from "@/lib/market/providers/types";

/**
 * Binance: velas públicas sin clave para cripto.
 * Documentación: GET /api/v3/klines
 */

const INTERVALS: Record<Timeframe, string> = {
  "1m": "1m",
  "5m": "5m",
  "15m": "15m",
  "1h": "1h",
  "4h": "4h",
  "1d": "1d",
};

/** Binance cotiza contra USDT. BTCUSD → BTCUSDT. */
const QUOTE_ALIASES = ["USDT", "USDC", "FDUSD", "BUSD", "BTC", "ETH", "BNB"];

type Kline = [
  number,
  string,
  string,
  string,
  string,
  string,
  number,
  ...unknown[],
];

function toBinanceSymbol(symbol: string): string {
  const normalized = symbol.toUpperCase().replace(/[^A-Z0-9]/g, "");

  if (QUOTE_ALIASES.some((quote) => normalized.endsWith(quote))) {
    return normalized;
  }

  if (normalized.endsWith("USD")) {
    return `${normalized.slice(0, -3)}USDT`;
  }

  return normalized;
}

export const binanceProvider: CandleProvider = {
  id: "binance",
  label: "Binance",
  supports: (market: Market) => market === "crypto",

  async fetch({ symbol, timeframe, bars }: CandleRequest): Promise<Candle[]> {
    const binanceSymbol = toBinanceSymbol(symbol);
    const interval = INTERVALS[timeframe];
    const pageSize = 1000;
    const wanted = Math.min(Math.max(bars, 50), 5_000);

    let collected: Candle[] = [];
    let endTime: number | null = null;

    while (collected.length < wanted) {
      const params = new URLSearchParams({
        symbol: binanceSymbol,
        interval,
        limit: String(Math.min(pageSize, wanted - collected.length + 1)),
      });
      if (endTime !== null) params.set("endTime", String(endTime));

      const data = await fetchJson<Kline[]>(
        `https://api.binance.com/api/v3/klines?${params.toString()}`,
      );

      if (!Array.isArray(data) || data.length === 0) break;

      const batch: Candle[] = data.map((kline) => ({
        time: kline[0],
        open: Number(kline[1]),
        high: Number(kline[2]),
        low: Number(kline[3]),
        close: Number(kline[4]),
        volume: Number(kline[5]),
      }));

      collected = [...batch, ...collected];
      endTime = batch[0].time - 1;

      if (batch.length < pageSize) break;
    }

    if (collected.length === 0) {
      throw new ProviderError(
        `Binance no devolvió velas para ${binanceSymbol} (${interval}).`,
      );
    }

    // Descarta la vela en curso: su cierre todavía no existe.
    const now = Date.now();
    const closed = collected.filter((candle) => candle.time < now);
    const candles = closed.length > 0 ? closed : collected;

    return candles.slice(-wanted);
  },
};
