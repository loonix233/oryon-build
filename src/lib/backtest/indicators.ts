import type { Candle } from "@/lib/market/types";
import type { IndicatorSpec } from "@/lib/strategy/schema";

/**
 * Series de indicadores. Cada serie tiene la misma longitud que las velas y
 * usa `null` mientras el indicador no tiene suficientes datos.
 */
export type Series = Array<number | null>;

function sourceValues(candles: Candle[], source: IndicatorSpec["source"]) {
  return candles.map((candle) => candle[source]);
}

export function sma(values: number[], period: number): Series {
  const out: Series = new Array(values.length).fill(null);
  let sum = 0;

  for (let i = 0; i < values.length; i += 1) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }

  return out;
}

export function ema(values: number[], period: number): Series {
  const out: Series = new Array(values.length).fill(null);
  if (values.length < period) return out;

  const k = 2 / (period + 1);
  let seed = 0;
  for (let i = 0; i < period; i += 1) seed += values[i];

  let previous = seed / period;
  out[period - 1] = previous;

  for (let i = period; i < values.length; i += 1) {
    previous = values[i] * k + previous * (1 - k);
    out[i] = previous;
  }

  return out;
}

/** RSI de Wilder. */
export function rsi(values: number[], period: number): Series {
  const out: Series = new Array(values.length).fill(null);
  if (values.length <= period) return out;

  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i += 1) {
    const delta = values[i] - values[i - 1];
    if (delta >= 0) gain += delta;
    else loss -= delta;
  }

  let avgGain = gain / period;
  let avgLoss = loss / period;
  out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = period + 1; i < values.length; i += 1) {
    const delta = values[i] - values[i - 1];
    const currentGain = delta > 0 ? delta : 0;
    const currentLoss = delta < 0 ? -delta : 0;
    avgGain = (avgGain * (period - 1) + currentGain) / period;
    avgLoss = (avgLoss * (period - 1) + currentLoss) / period;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }

  return out;
}

/** ATR de Wilder sobre el rango verdadero. */
export function atr(candles: Candle[], period: number): Series {
  const out: Series = new Array(candles.length).fill(null);
  if (candles.length <= period) return out;

  const trueRanges: number[] = [candles[0].high - candles[0].low];
  for (let i = 1; i < candles.length; i += 1) {
    const { high, low } = candles[i];
    const previousClose = candles[i - 1].close;
    trueRanges.push(
      Math.max(
        high - low,
        Math.abs(high - previousClose),
        Math.abs(low - previousClose),
      ),
    );
  }

  let sum = 0;
  for (let i = 1; i <= period; i += 1) sum += trueRanges[i];
  let previous = sum / period;
  out[period] = previous;

  for (let i = period + 1; i < candles.length; i += 1) {
    previous = (previous * (period - 1) + trueRanges[i]) / period;
    out[i] = previous;
  }

  return out;
}

export function computeIndicator(
  candles: Candle[],
  spec: IndicatorSpec,
): Series {
  const values = sourceValues(candles, spec.source);
  switch (spec.kind) {
    case "sma":
      return sma(values, spec.period);
    case "ema":
      return ema(values, spec.period);
    case "rsi":
      return rsi(values, spec.period);
    case "atr":
      return atr(candles, spec.period);
  }
}

/** Calcula todas las series de una estrategia, indexadas por id. */
export function computeIndicatorMap(
  candles: Candle[],
  specs: IndicatorSpec[],
): Record<string, Series> {
  const map: Record<string, Series> = {};
  for (const spec of specs) map[spec.id] = computeIndicator(candles, spec);
  return map;
}
