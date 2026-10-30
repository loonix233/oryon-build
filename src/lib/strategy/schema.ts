import { z } from "zod";
import type { Market, Timeframe } from "@/lib/market/types";

/**
 * Modelo de estrategia de Oryon.
 *
 * Es la pieza central del producto: el editor visual, la IA y el motor de
 * backtesting hablan el mismo formato. Una estrategia es datos, no código,
 * para que sea versionable, comparable y validable de forma determinista.
 */

export const SCHEMA_VERSION = 1 as const;

export const timeframeSchema = z.enum(["1m", "5m", "15m", "1h", "4h", "1d"]);
export const marketSchema = z.enum(["forex", "crypto"]);

export const indicatorKindSchema = z.enum(["sma", "ema", "rsi", "atr"]);

export const indicatorSchema = z.object({
  id: z
    .string()
    .min(1)
    .max(32)
    .regex(/^[a-z][a-z0-9_]*$/, "El id debe ser snake_case en minúsculas"),
  kind: indicatorKindSchema,
  period: z.number().int().min(1).max(500),
  source: z.enum(["open", "high", "low", "close"]).default("close"),
});

export const patternKindSchema = z.enum([
  "bullishEngulfing",
  "bearishEngulfing",
  "hammer",
  "shootingStar",
  "doji",
  "breakoutHigh",
  "breakoutLow",
]);

export const operandSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("price"),
    field: z.enum(["open", "high", "low", "close"]),
  }),
  z.object({ type: z.literal("indicator"), indicatorId: z.string().min(1) }),
  z.object({ type: z.literal("constant"), value: z.number().finite() }),
  z.object({
    type: z.literal("pattern"),
    pattern: patternKindSchema,
    /** Velas para las rupturas de máximo/mínimo. */
    bars: z.number().int().min(2).max(200).default(20),
  }),
]);

export const comparatorSchema = z.enum([
  "gt",
  "gte",
  "lt",
  "lte",
  "crossAbove",
  "crossBelow",
]);

export const conditionSchema = z.object({
  left: operandSchema,
  op: comparatorSchema,
  right: operandSchema,
});

export type Operand = z.infer<typeof operandSchema>;
export type PatternKind = z.infer<typeof patternKindSchema>;
export type Comparator = z.infer<typeof comparatorSchema>;
export type Condition = z.infer<typeof conditionSchema>;

export type ConditionNode = Condition | ConditionGroup;

export interface ConditionGroup {
  mode: "all" | "any";
  conditions: ConditionNode[];
}

export const conditionGroupSchema: z.ZodType<ConditionGroup> = z.lazy(() =>
  z.object({
    mode: z.enum(["all", "any"]),
    conditions: z
      .array(z.union([conditionSchema, conditionGroupSchema]))
      .min(1)
      .max(32),
  }),
);

export const riskSchema = z.object({
  /** % del equity asignado a cada operación. */
  positionSizePct: z.number().min(0.1).max(100).default(100),
  /** Stop loss en % del precio de entrada. `null` lo desactiva. */
  stopLossPct: z.number().min(0).max(100).nullable().default(2),
  /** Take profit en % del precio de entrada. `null` lo desactiva. */
  takeProfitPct: z.number().min(0).max(100).nullable().default(4),
  /** Cierre forzoso tras N velas. `null` lo desactiva. */
  maxBarsInTrade: z.number().int().min(1).max(10_000).nullable().default(null),
});

export const costsSchema = z.object({
  /** Spread en % aplicado al entrar y al salir. */
  spreadPct: z.number().min(0).max(5).default(0.01),
  /** Comisión en % del notional, por lado. */
  commissionPct: z.number().min(0).max(5).default(0.02),
  /** Deslizamiento en % del precio, por lado. */
  slippagePct: z.number().min(0).max(5).default(0.01),
});

export const strategySchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  name: z.string().min(1).max(80),
  description: z.string().max(500).default(""),
  market: marketSchema,
  symbol: z.string().min(1).max(24),
  timeframe: timeframeSchema,
  direction: z.enum(["long", "short", "both"]).default("both"),
  /** Si la señal contraria cierra la posición abierta (y la invierte). */
  reverseOnOpposite: z.boolean().default(true),
  indicators: z.array(indicatorSchema).max(16).default([]),
  entry: z.object({
    long: conditionGroupSchema.nullable().default(null),
    short: conditionGroupSchema.nullable().default(null),
  }),
  exit: z.object({
    long: conditionGroupSchema.nullable().default(null),
    short: conditionGroupSchema.nullable().default(null),
  }),
  risk: riskSchema,
  costs: costsSchema,
});

export type IndicatorSpec = z.infer<typeof indicatorSchema>;
export type Strategy = z.infer<typeof strategySchema>;
export type StrategyInput = z.input<typeof strategySchema>;
export type MarketSymbol = { market: Market; timeframe: Timeframe };

/**
 * Valida una estrategia y devuelve errores legibles en lugar de lanzar.
 * Es el punto único de validación: la IA, el editor y la API pasan por aquí.
 */
export function validateStrategy(
  input: unknown,
):
  | { ok: true; strategy: Strategy }
  | { ok: false; errors: string[] } {
  const parsed = strategySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((issue) => {
        const path = issue.path.join(".");
        return path ? `${path}: ${issue.message}` : issue.message;
      }),
    };
  }

  const strategy = parsed.data;
  const errors: string[] = [];
  const ids = new Set<string>();

  for (const indicator of strategy.indicators) {
    if (ids.has(indicator.id)) {
      errors.push(`indicators: id duplicado "${indicator.id}"`);
    }
    ids.add(indicator.id);
  }

  const groups: Array<[string, ConditionGroup | null]> = [
    ["entry.long", strategy.entry.long],
    ["entry.short", strategy.entry.short],
    ["exit.long", strategy.exit.long],
    ["exit.short", strategy.exit.short],
  ];

  for (const [label, group] of groups) {
    if (!group) continue;
    walkGroup(group, (condition) => {
      for (const operand of [condition.left, condition.right]) {
        if (operand.type === "indicator" && !ids.has(operand.indicatorId)) {
          errors.push(
            `${label}: referencia a indicador inexistente "${operand.indicatorId}"`,
          );
        }
      }
    });
  }

  if (strategy.direction !== "short" && !strategy.entry.long) {
    errors.push("entry.long: falta la condición de entrada en largo");
  }
  if (strategy.direction !== "long" && !strategy.entry.short) {
    errors.push("entry.short: falta la condición de entrada en corto");
  }

  return errors.length > 0 ? { ok: false, errors } : { ok: true, strategy };
}

export function walkGroup(
  group: ConditionGroup,
  visit: (condition: Condition) => void,
): void {
  for (const node of group.conditions) {
    if ("mode" in node) {
      walkGroup(node, visit);
    } else {
      visit(node);
    }
  }
}
