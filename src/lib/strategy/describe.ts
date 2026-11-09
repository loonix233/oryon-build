import { indicatorLabel } from "@/lib/strategy/indicator-meta";
import type {
  Comparator,
  Condition,
  ConditionGroup,
  IndicatorSpec,
  Operand,
} from "@/lib/strategy/schema";

const COMPARATOR_LABEL: Record<Comparator, string> = {
  gt: ">",
  gte: "≥",
  lt: "<",
  lte: "≤",
  crossAbove: "cruza ↑",
  crossBelow: "cruza ↓",
};

const PRICE_LABEL = "precio";

const PATTERN_LABEL: Record<string, string> = {
  bullishEngulfing: "envolvente alcista",
  bearishEngulfing: "envolvente bajista",
  hammer: "martillo",
  shootingStar: "estrella fugaz",
  doji: "doji",
  breakoutHigh: "ruptura de máximo",
  breakoutLow: "ruptura de mínimo",
};

export function operandLabel(
  operand: Operand,
  indicators: IndicatorSpec[],
): string {
  switch (operand.type) {
    case "price":
      return `${PRICE_LABEL} (${operand.field})`;
    case "constant":
      return String(operand.value);
    case "indicator": {
      const indicator = indicators.find(
        (item) => item.id === operand.indicatorId,
      );
      return indicator ? indicatorLabel(indicator) : operand.indicatorId;
    }
    case "pattern": {
      const label = PATTERN_LABEL[operand.pattern] ?? operand.pattern;
      return operand.pattern === "breakoutHigh" || operand.pattern === "breakoutLow"
        ? `${label} (${operand.bars})`
        : label;
    }
    case "higherTimeframe": {
      const prefix = `${operand.timeframe}`;
      if (operand.source === "price") {
        return `${prefix} precio (${operand.field})`;
      }
      const indicator = indicators.find(
        (item) => item.id === operand.indicatorId,
      );
      return `${prefix} ${
        indicator ? indicatorLabel(indicator) : operand.indicatorId ?? "indicador"
      }`;
    }
  }
}

export function conditionLabel(
  condition: Condition,
  indicators: IndicatorSpec[],
): string {
  return `${operandLabel(condition.left, indicators)} ${
    COMPARATOR_LABEL[condition.op]
  } ${operandLabel(condition.right, indicators)}`;
}

/** Resumen legible de un grupo, p. ej. «RSI(14) < 30 y precio (close) > SMA(50)». */
export function groupLabel(
  group: ConditionGroup | null,
  indicators: IndicatorSpec[],
): string {
  if (!group) return "sin condición";

  const parts = group.conditions.map((node) =>
    "mode" in node
      ? `(${groupLabel(node, indicators)})`
      : conditionLabel(node, indicators),
  );

  return parts.join(group.mode === "all" ? " y " : " o ");
}
