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
      return indicator
        ? `${indicator.kind.toUpperCase()}(${indicator.period})`
        : operand.indicatorId;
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
