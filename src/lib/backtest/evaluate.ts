import { detectPattern } from "@/lib/backtest/patterns";
import type { Series } from "@/lib/backtest/indicators";
import type { Candle } from "@/lib/market/types";
import type {
  Comparator,
  Condition,
  ConditionGroup,
  Operand,
} from "@/lib/strategy/schema";

/**
 * Evaluación de condiciones compartida por el backtest y la operación en vivo.
 * Es una función pura: mismas velas, mismos indicadores, mismo resultado.
 */

export function operandValue(
  operand: Operand,
  candles: Candle[],
  indicators: Record<string, Series>,
  index: number,
): number | null {
  switch (operand.type) {
    case "price":
      return candles[index][operand.field];
    case "constant":
      return operand.value;
    case "indicator": {
      const series = indicators[operand.indicatorId];
      if (!series) return null;
      return series[index];
    }
    case "pattern":
      // Los patrones son booleanos: 1 si se cumple y 0 si no. Se comparan con
      // un valor (por ejemplo, `> 0`).
      return detectPattern(candles, index, operand.pattern, operand.bars)
        ? 1
        : 0;
  }
}

function compare(left: number, right: number, op: Comparator): boolean {
  switch (op) {
    case "gt":
      return left > right;
    case "gte":
      return left >= right;
    case "lt":
      return left < right;
    case "lte":
      return left <= right;
    default:
      return false;
  }
}

export function evaluateCondition(
  condition: Condition,
  candles: Candle[],
  indicators: Record<string, Series>,
  index: number,
): boolean {
  if (index < 1) return false;

  const left = operandValue(condition.left, candles, indicators, index);
  const right = operandValue(condition.right, candles, indicators, index);
  if (left === null || right === null) return false;

  if (condition.op === "crossAbove" || condition.op === "crossBelow") {
    const previousLeft = operandValue(
      condition.left,
      candles,
      indicators,
      index - 1,
    );
    const previousRight = operandValue(
      condition.right,
      candles,
      indicators,
      index - 1,
    );
    if (previousLeft === null || previousRight === null) return false;

    return condition.op === "crossAbove"
      ? previousLeft <= previousRight && left > right
      : previousLeft >= previousRight && left < right;
  }

  return compare(left, right, condition.op);
}

export function evaluateGroup(
  group: ConditionGroup,
  candles: Candle[],
  indicators: Record<string, Series>,
  index: number,
): boolean {
  const results = group.conditions.map((node) =>
    "mode" in node
      ? evaluateGroup(node, candles, indicators, index)
      : evaluateCondition(node, candles, indicators, index),
  );

  return group.mode === "all" ? results.every(Boolean) : results.some(Boolean);
}
