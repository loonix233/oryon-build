import type { Candle, Market, Timeframe } from "@/lib/market/types";

export interface CandleRequest {
  symbol: string;
  market: Market;
  timeframe: Timeframe;
  bars: number;
}

export interface CandleProvider {
  id: string;
  label: string;
  supports(market: Market): boolean;
  fetch(request: CandleRequest): Promise<Candle[]>;
}

export class ProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProviderError";
  }
}

export async function fetchJson<T>(
  url: string,
  timeoutMs = 12_000,
): Promise<T> {
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      Accept: "application/json",
      "User-Agent": "Oryon/0.1 (strategy research tool)",
    },
  });

  if (!response.ok) {
    throw new ProviderError(`HTTP ${response.status} en ${new URL(url).host}`);
  }

  return (await response.json()) as T;
}

/**
 * Reagrupa velas en bloques temporales mayores (por ejemplo 60m → 4h).
 * Se usa cuando el proveedor no ofrece la temporalidad pedida.
 */
export function resample(candles: Candle[], factor: number): Candle[] {
  if (factor <= 1 || candles.length === 0) return candles;

  const out: Candle[] = [];

  for (let i = 0; i < candles.length; i += factor) {
    const chunk = candles.slice(i, i + factor);
    if (chunk.length === 0) continue;

    out.push({
      time: chunk[0].time,
      open: chunk[0].open,
      high: Math.max(...chunk.map((candle) => candle.high)),
      low: Math.min(...chunk.map((candle) => candle.low)),
      close: chunk[chunk.length - 1].close,
      volume: chunk.reduce((sum, candle) => sum + candle.volume, 0),
    });
  }

  return out;
}
