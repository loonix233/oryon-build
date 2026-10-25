import type { Candle, Market, Timeframe } from "@/lib/market/types";
import { TIMEFRAME_MINUTES } from "@/lib/market/types";

/**
 * Generador de datos sintéticos determinista.
 *
 * Sirve para que el laboratorio funcione sin depender de un proveedor de datos.
 * NO es una simulación fiel de mercado: no reproduce colas gruesas ni
 * regímenes. Cuando se conecte un proveedor real, esta función se sustituye.
 */

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export interface SyntheticOptions {
  symbol: string;
  market: Market;
  timeframe: Timeframe;
  bars?: number;
  seed?: string;
  startPrice?: number;
  /** Volatilidad por vela, en tanto por uno. */
  volatility?: number;
  /** Deriva por vela, en tanto por uno. */
  drift?: number;
}

const DEFAULT_PRICE: Record<Market, number> = {
  forex: 1.085,
  crypto: 64_000,
};

export function generateCandles(options: SyntheticOptions): Candle[] {
  const {
    symbol,
    market,
    timeframe,
    bars = 1_500,
    seed = `${symbol}-${timeframe}`,
    startPrice = DEFAULT_PRICE[market],
    volatility = market === "crypto" ? 0.006 : 0.0009,
    drift = 0.00002,
  } = options;

  const random = mulberry32(hashString(seed));
  const stepMs = TIMEFRAME_MINUTES[timeframe] * 60_000;

  // Empezamos en una fecha fija para que el resultado sea reproducible.
  const start = Date.UTC(2023, 0, 2);

  const candles: Candle[] = [];
  let price = startPrice;

  for (let i = 0; i < bars; i += 1) {
    // Ruido gaussiano aproximado (Box-Muller).
    const u1 = Math.max(random(), Number.EPSILON);
    const u2 = random();
    const gaussian = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);

    const open = price;
    const close = Math.max(
      open * Math.exp(drift + volatility * gaussian),
      open * 0.5,
    );

    const bodyHigh = Math.max(open, close);
    const bodyLow = Math.min(open, close);
    const wick = Math.abs(close - open) * (0.4 + random());
    const high = bodyHigh + wick * random();
    const low = bodyLow - wick * random();

    const volume = Math.round(
      (market === "crypto" ? 120 : 900) * (0.5 + random()),
    );

    candles.push({
      time: start + i * stepMs,
      open: round(open, market),
      high: round(high, market),
      low: round(low, market),
      close: round(close, market),
      volume,
    });

    price = close;
  }

  return candles;
}

function round(value: number, market: Market): number {
  const digits = market === "crypto" ? 2 : 5;
  return Number(value.toFixed(digits));
}
