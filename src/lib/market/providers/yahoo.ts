import type { Candle, Market, Timeframe } from "@/lib/market/types";
import { TIMEFRAME_MINUTES } from "@/lib/market/types";
import {
  ProviderError,
  fetchJson,
  resample,
  type CandleProvider,
  type CandleRequest,
} from "@/lib/market/providers/types";

/**
 * Yahoo Finance: endpoint público de gráficos, sin clave.
 * Es una API no oficial: puede cambiar o limitar peticiones.
 * Se usa para forex porque no hay fuente gratuita con clave cero y velas intradía.
 */

const INTERVALS: Record<Timeframe, string> = {
  "1m": "1m",
  "5m": "5m",
  "15m": "15m",
  "1h": "60m",
  "4h": "60m",
  "1d": "1d",
};

/** Yahoo limita cuánto histórico sirve según el intervalo. */
const MAX_DAYS: Record<Timeframe, number> = {
  "1m": 7,
  "5m": 60,
  "15m": 60,
  "1h": 730,
  "4h": 730,
  "1d": 3650,
};

const RANGES = [
  { key: "1d", days: 1 },
  { key: "5d", days: 5 },
  { key: "1mo", days: 31 },
  { key: "3mo", days: 93 },
  { key: "6mo", days: 186 },
  { key: "1y", days: 365 },
  { key: "2y", days: 730 },
  { key: "5y", days: 1825 },
  { key: "10y", days: 3650 },
];

const FOREX_ALIASES: Record<string, string> = {
  XAUUSD: "GC=F",
  XAGUSD: "SI=F",
  XPTUSD: "PL=F",
  USOIL: "CL=F",
  UKOIL: "BZ=F",
  SPX500: "^GSPC",
  NAS100: "^NDX",
  US30: "^DJI",
  GER40: "^GDAXI",
};

function toYahooSymbol(symbol: string, market: Market): string {
  const normalized = symbol.toUpperCase().replace(/\s/g, "");

  if (normalized.includes("=") || normalized.startsWith("^")) {
    return normalized;
  }

  const alias = FOREX_ALIASES[normalized];
  if (alias) return alias;

  if (market === "forex") {
    return `${normalized}=X`;
  }

  // Cripto en Yahoo: BTC-USD
  if (normalized.endsWith("USD") && !normalized.includes("-")) {
    return `${normalized.slice(0, -3)}-USD`;
  }

  return normalized;
}

function pickRange(timeframe: Timeframe, bars: number): string {
  const minutesPerBar = TIMEFRAME_MINUTES[timeframe];
  const neededDays = ((bars * minutesPerBar) / 1440) * 1.2;
  const limit = MAX_DAYS[timeframe];

  const fitting = RANGES.find(
    (range) => range.days >= neededDays && range.days <= limit,
  );
  if (fitting) return fitting.key;

  const capped = RANGES.filter((range) => range.days <= limit).at(-1);
  return capped?.key ?? "1mo";
}

interface YahooChartResponse {
  chart: {
    result?: Array<{
      meta?: { symbol?: string };
      timestamp?: number[];
      indicators?: {
        quote?: Array<{
          open?: Array<number | null>;
          high?: Array<number | null>;
          low?: Array<number | null>;
          close?: Array<number | null>;
          volume?: Array<number | null>;
        }>;
      };
    }>;
    error?: { description?: string } | null;
  };
}

export const yahooProvider: CandleProvider = {
  id: "yahoo",
  label: "Yahoo Finance",
  supports: (market: Market) => market === "forex",

  async fetch({ symbol, market, timeframe, bars }: CandleRequest): Promise<Candle[]> {
    const yahooSymbol = toYahooSymbol(symbol, market);
    const interval = INTERVALS[timeframe];
    const range = pickRange(timeframe, bars);
    const wanted = Math.min(Math.max(bars, 50), 5_000);

    const url =
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}` +
      `?interval=${interval}&range=${range}&includePrePost=false`;

    const data = await fetchJson<YahooChartResponse>(url);
    const result = data.chart.result?.[0];

    if (!result || !result.timestamp || !result.indicators?.quote?.[0]) {
      const reason = data.chart.error?.description ?? "respuesta vacía";
      throw new ProviderError(
        `Yahoo no devolvió velas para ${yahooSymbol} (${reason}).`,
      );
    }

    const quote = result.indicators.quote[0];
    const candles: Candle[] = [];

    for (let i = 0; i < result.timestamp.length; i += 1) {
      const open = quote.open?.[i];
      const high = quote.high?.[i];
      const low = quote.low?.[i];
      const close = quote.close?.[i];

      if (
        open == null ||
        high == null ||
        low == null ||
        close == null
      ) {
        continue;
      }

      candles.push({
        time: result.timestamp[i] * 1000,
        open,
        high,
        low,
        close,
        volume: quote.volume?.[i] ?? 0,
      });
    }

    if (candles.length === 0) {
      throw new ProviderError(
        `Yahoo devolvió ${yahooSymbol} sin velas válidas en el rango ${range}.`,
      );
    }

    // Yahoo no ofrece 4h: se agrupa desde 60m.
    const adjusted =
      timeframe === "4h" ? resample(candles, 4) : candles;

    return adjusted.slice(-wanted);
  },
};
