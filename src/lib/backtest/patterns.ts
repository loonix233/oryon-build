import type { Candle } from "@/lib/market/types";
import type { PatternKind } from "@/lib/strategy/schema";

/**
 * Detección de patrones de velas.
 *
 * Se evalúa sobre la vela cerrada `index` (nunca la que se está formando) y la
 * anterior. Todo es determinista y sin estado: las mismas velas dan el mismo
 * resultado en backtest y en vivo.
 */

interface Shape {
  body: number;
  range: number;
  upper: number;
  lower: number;
  bullish: boolean;
  bearish: boolean;
}

function shape(candle: Candle): Shape {
  const body = Math.abs(candle.close - candle.open);
  const range = candle.high - candle.low;
  return {
    body,
    range,
    upper: candle.high - Math.max(candle.open, candle.close),
    lower: Math.min(candle.open, candle.close) - candle.low,
    bullish: candle.close > candle.open,
    bearish: candle.close < candle.open,
  };
}

function engulfing(previous: Candle, current: Candle): boolean {
  const prev = shape(previous);
  const now = shape(current);
  return (
    prev.bearish &&
    now.bullish &&
    current.open <= previous.close &&
    current.close >= previous.open &&
    now.body > prev.body
  );
}

function bearishEngulfing(previous: Candle, current: Candle): boolean {
  const prev = shape(previous);
  const now = shape(current);
  return (
    prev.bullish &&
    now.bearish &&
    current.open >= previous.close &&
    current.close <= previous.open &&
    now.body > prev.body
  );
}

function hammer(candle: Candle): boolean {
  const { body, range, lower, upper } = shape(candle);
  if (range <= 0) return false;
  return body <= range * 0.35 && lower >= body * 2 && upper <= range * 0.25;
}

function shootingStar(candle: Candle): boolean {
  const { body, range, upper, lower } = shape(candle);
  if (range <= 0) return false;
  return body <= range * 0.35 && upper >= body * 2 && lower <= range * 0.25;
}

function doji(candle: Candle): boolean {
  const { body, range } = shape(candle);
  return range > 0 && body <= range * 0.1;
}

export function detectPattern(
  candles: Candle[],
  index: number,
  pattern: PatternKind,
  bars = 20,
): boolean {
  if (index < 0 || index >= candles.length) return false;

  const current = candles[index];

  switch (pattern) {
    case "bullishEngulfing":
      return index >= 1 && engulfing(candles[index - 1], current);
    case "bearishEngulfing":
      return index >= 1 && bearishEngulfing(candles[index - 1], current);
    case "hammer":
      return hammer(current);
    case "shootingStar":
      return shootingStar(current);
    case "doji":
      return doji(current);
    case "breakoutHigh": {
      if (index < bars) return false;
      let highest = -Infinity;
      for (let i = index - bars; i < index; i += 1) {
        if (candles[i].high > highest) highest = candles[i].high;
      }
      return current.close > highest;
    }
    case "breakoutLow": {
      if (index < bars) return false;
      let lowest = Infinity;
      for (let i = index - bars; i < index; i += 1) {
        if (candles[i].low < lowest) lowest = candles[i].low;
      }
      return current.close < lowest;
    }
    default:
      return false;
  }
}
