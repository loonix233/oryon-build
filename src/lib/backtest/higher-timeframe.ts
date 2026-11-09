import type { Candle, Timeframe } from "@/lib/market/types";
import { TIMEFRAME_MINUTES } from "@/lib/market/types";
import { computeIndicatorMap, type Series } from "@/lib/backtest/indicators";
import {
  walkGroup,
  type ConditionGroup,
  type Operand,
  type Strategy,
} from "@/lib/strategy/schema";

/**
 * Condiciones multi-temporalidad.
 *
 * Las velas base se agrupan en bloques de la temporalidad superior. En cada
 * vela base solo se usa la última vela superior **cerrada**, así que una
 * condición de 4h no puede ver el futuro mientras se está formando.
 */

export interface HigherTimeframeSeries {
  candles: Candle[];
  indicators: Record<string, Series>;
  /** Instante en el que cada vela superior queda cerrada. */
  closeTimes: number[];
}

export type HigherTimeframeMap = Partial<Record<Timeframe, HigherTimeframeSeries>>;

function operands(group: ConditionGroup | null, out: Operand[]): void {
  if (!group) return;
  walkGroup(group, (condition) => {
    out.push(condition.left, condition.right);
  });
}

export function collectHigherTimeframes(strategy: Strategy): Timeframe[] {
  const found = new Set<Timeframe>();
  const operandsList: Operand[] = [];
  operands(strategy.entry.long, operandsList);
  operands(strategy.entry.short, operandsList);
  operands(strategy.exit.long, operandsList);
  operands(strategy.exit.short, operandsList);

  for (const operand of operandsList) {
    if (operand.type === "higherTimeframe") found.add(operand.timeframe);
  }
  return [...found];
}

function bucketStart(time: number, stepMs: number): number {
  return Math.floor(time / stepMs) * stepMs;
}

/** Agrega velas base en velas de la temporalidad pedida. */
export function resampleCandles(
  candles: Candle[],
  timeframe: Timeframe,
): Candle[] {
  const stepMs = TIMEFRAME_MINUTES[timeframe] * 60_000;
  if (stepMs <= 0 || candles.length === 0) return [];

  const out: Candle[] = [];
  let current: Candle | null = null;

  for (const candle of candles) {
    const start = bucketStart(candle.time, stepMs);
    if (!current || current.time !== start) {
      if (current) out.push(current);
      current = {
        time: start,
        open: candle.open,
        high: candle.high,
        low: candle.low,
        close: candle.close,
        volume: candle.volume,
      };
      continue;
    }

    current.high = Math.max(current.high, candle.high);
    current.low = Math.min(current.low, candle.low);
    current.close = candle.close;
    current.volume += candle.volume;
  }

  if (current) out.push(current);
  return out;
}

export function buildHigherTimeframeMap(
  strategy: Strategy,
  candles: Candle[],
): HigherTimeframeMap {
  const timeframes = collectHigherTimeframes(strategy);
  const map: HigherTimeframeMap = {};

  for (const timeframe of timeframes) {
    const resampled = resampleCandles(candles, timeframe);
    const stepMs = TIMEFRAME_MINUTES[timeframe] * 60_000;
    map[timeframe] = {
      candles: resampled,
      indicators: computeIndicatorMap(resampled, strategy.indicators),
      closeTimes: resampled.map((candle) => candle.time + stepMs),
    };
  }

  return map;
}

/**
 * Índice de la última vela superior cerrada en el instante de cierre de la
 * vela base. Devuelve -1 si aún no hay ninguna.
 */
export function higherTimeframeIndex(
  context: HigherTimeframeSeries,
  baseTime: number,
  baseTimeframe: Timeframe,
): number {
  const closeTime = baseTime + TIMEFRAME_MINUTES[baseTimeframe] * 60_000;
  let low = 0;
  let high = context.closeTimes.length - 1;
  let found = -1;

  while (low <= high) {
    const middle = (low + high) >> 1;
    if (context.closeTimes[middle] <= closeTime) {
      found = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }

  return found;
}
