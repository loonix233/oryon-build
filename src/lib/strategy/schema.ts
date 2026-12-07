import { z } from "zod";
import { TIMEFRAME_MINUTES, type Market, type Timeframe } from "@/lib/market/types";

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

/**
 * Modelo de trading al que pertenece la estrategia.
 *
 * Es una etiqueta guiada: el motor sigue ejecutando las reglas (indicadores,
 * condiciones y riesgo) que haya en la definición. Para los modelos que el
 * motor no puede simular (arbitraje, martingala) el editor avisa en vez de
 * fingir que el backtest los reproduce.
 */
export const tradingModels = [
  "scalping",
  "dayTrading",
  "swing",
  "position",
  "grid",
  "arbitrage",
  "trendFollowing",
  "martingale",
] as const;

export const tradingModelSchema = z.enum(tradingModels);

/** Sesiones de mercado usadas por el filtro horario y el spread variable. */
export const sessionSchema = z.enum([
  "asia",
  "london",
  "overlap",
  "newYork",
  "offHours",
]);

export type Session = z.infer<typeof sessionSchema>;

/**
 * Catálogo de indicadores. La lista es la fuente de verdad para el esquema, el
 * motor, el editor y la exportación: añadir uno aquí obliga a implementarlo.
 */
export const indicatorKinds = [
  // Medias
  "sma",
  "ema",
  "wma",
  "smma",
  "hma",
  "dema",
  "tema",
  "vwma",
  "kama",
  // Osciladores
  "rsi",
  "stochK",
  "stochD",
  "stochRsiK",
  "stochRsiD",
  "williamsR",
  "cci",
  "roc",
  "momentum",
  "trix",
  "dpo",
  "cmo",
  "rvi",
  "adx",
  "plusDI",
  "minusDI",
  "aroonUp",
  "aroonDown",
  "aroonOsc",
  "ultimate",
  // MACD y PPO
  "macd",
  "macdSignal",
  "macdHist",
  "ppo",
  "ppoSignal",
  "ppoHist",
  // Bandas y canales
  "bollingerUpper",
  "bollingerMiddle",
  "bollingerLower",
  "bollingerPercentB",
  "bollingerBandwidth",
  "keltnerUpper",
  "keltnerMiddle",
  "keltnerLower",
  "donchianUpper",
  "donchianMiddle",
  "donchianLower",
  "supertrend",
  "supertrendDirection",
  "ichimokuTenkan",
  "ichimokuKijun",
  "ichimokuSpanA",
  "ichimokuSpanB",
  // Volatilidad y volumen
  "atr",
  "natr",
  "stddev",
  "variance",
  "trueRange",
  "obv",
  "mfi",
  "adLine",
  "cmf",
  "vwap",
  "volumeSma",
  "forceIndex",
  "easeOfMovement",
  "awesomeOscillator",
] as const;

export const indicatorKindSchema = z.enum(indicatorKinds);

export const indicatorSchema = z.object({
  id: z
    .string()
    .min(1)
    .max(32)
    .regex(/^[a-z][a-z0-9_]*$/, "El id debe ser snake_case en minúsculas"),
  kind: indicatorKindSchema,
  period: z.number().int().min(1).max(500),
  /** Segundo periodo: señal de MACD/PPO/estocástico, kijun de Ichimoku, etc. */
  period2: z.number().int().min(1).max(500).optional(),
  /** Tercer periodo: señal del estocástico RSI, span B de Ichimoku, etc. */
  period3: z.number().int().min(1).max(500).optional(),
  /** Multiplicador de desviación (Bollinger, Keltner) o del ATR (SuperTrend). */
  multiplier: z.number().min(0.1).max(100).optional(),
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
  /**
   * Condición de otra temporalidad. Se evalúa con la última vela cerrada de
   * esa temporalidad, agregando las velas base para no mirar el futuro.
   */
  z.object({
    type: z.literal("higherTimeframe"),
    timeframe: timeframeSchema,
    source: z.enum(["price", "indicator"]).default("price"),
    field: z.enum(["open", "high", "low", "close"]).default("close"),
    indicatorId: z.string().min(1).max(32).optional(),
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

/** Cómo se coloca el stop o el objetivo. */
export const exitModeSchema = z.enum(["percent", "atr", "swing", "none"]);
/** Cómo se arrastra el stop a medida que el precio avanza. */
export const trailingModeSchema = z.enum(["none", "percent", "atr"]);

export const sizingModeSchema = z.enum(["equityPct", "riskPct"]);

export const riskSchema = z.object({
  /** % del equity asignado a cada operación (modo equityPct o respaldo). */
  positionSizePct: z.number().min(0.1).max(100).default(100),

  /**
   * equityPct: tamaño = % del equity.
   * riskPct: tamaño calculado desde la distancia real al stop.
   */
  sizingMode: sizingModeSchema.optional(),
  /** % del equity que se arriesga por operación en modo riskPct. */
  riskPerTradePct: z.number().min(0.01).max(50).optional(),
  /** Apalancamiento máximo permitido en modo riskPct. */
  maxLeverage: z.number().min(1).max(50).optional(),
  /** Stop loss en % del precio de entrada. `null` lo desactiva. */
  stopLossPct: z.number().min(0).max(100).nullable().default(2),
  /** Take profit en % del precio de entrada. `null` lo desactiva. */
  takeProfitPct: z.number().min(0).max(100).nullable().default(4),
  /** Cierre forzoso tras N velas. `null` lo desactiva. */
  maxBarsInTrade: z.number().int().min(1).max(10_000).nullable().default(null),

  /**
   * Patrón del stop. `percent` usa `stopLossPct`; `atr` lo coloca a N ATR;
   * `swing` lo pone detrás del último mínimo/máximo; `none` opera sin stop.
   * Los valores por defecto conservan el comportamiento anterior.
   */
  stopLossMode: exitModeSchema.default("percent"),
  stopLossAtrPeriod: z.number().int().min(1).max(200).default(14),
  stopLossAtrMultiple: z.number().min(0.1).max(20).default(2),
  stopLossLookback: z.number().int().min(2).max(200).default(10),
  stopLossBufferPct: z.number().min(0).max(5).default(0.05),

  /** Patrón del objetivo, con la misma lógica que el stop. */
  takeProfitMode: exitModeSchema.default("percent"),
  takeProfitAtrPeriod: z.number().int().min(1).max(200).default(14),
  takeProfitAtrMultiple: z.number().min(0.1).max(20).default(3),
  takeProfitLookback: z.number().int().min(2).max(200).default(10),
  takeProfitBufferPct: z.number().min(0).max(5).default(0.05),

  /** Trailing stop: acerca el stop al precio cuando la operación va a favor. */
  trailingMode: trailingModeSchema.default("none"),
  trailingPct: z.number().min(0.01).max(100).default(1),
  trailingAtrPeriod: z.number().int().min(1).max(200).default(14),
  trailingAtrMultiple: z.number().min(0.1).max(20).default(1.5),
  /** % de recorrido a favor antes de empezar a arrastrar. 0 = desde ya. */
  trailingActivationPct: z.number().min(0).max(100).default(0),

  /** Trailing take profit: arrastra el objetivo a favor cuando el precio avanza. */
  trailingTakeProfitMode: trailingModeSchema.default("none"),
  trailingTakeProfitPct: z.number().min(0.01).max(100).default(2),
  trailingTakeProfitAtrPeriod: z.number().int().min(1).max(200).default(14),
  trailingTakeProfitAtrMultiple: z.number().min(0.1).max(20).default(3),
  /** % de recorrido a favor antes de empezar a arrastrar el objetivo. 0 = desde ya. */
  trailingTakeProfitActivationPct: z.number().min(0).max(100).default(0),

  /** Breakeven: mueve el stop a la entrada (o un poco mejor) al ganar X %. */
  breakevenEnabled: z.boolean().default(false),
  breakevenTriggerPct: z.number().min(0).max(100).default(1),
  breakevenOffsetPct: z.number().min(0).max(5).default(0.05),
});

export const sessionSpreadSchema = z.object({
  asia: z.number().min(0.1).max(10).optional(),
  london: z.number().min(0.1).max(10).optional(),
  overlap: z.number().min(0.1).max(10).optional(),
  newYork: z.number().min(0.1).max(10).optional(),
  offHours: z.number().min(0.1).max(10).optional(),
});

export const costsSchema = z.object({
  /** Spread en % aplicado una vez, al entrar. */
  spreadPct: z.number().min(0).max(5).default(0.02),
  /** Comisión en % del notional, por lado (0 en brókers solo-spread). */
  commissionPct: z.number().min(0).max(5).default(0),
  /** Deslizamiento en % del precio, por lado. */
  slippagePct: z.number().min(0).max(5).default(0.005),
  /**
   * Multiplicadores del spread por sesión. 1 = spread base. Permite modelar
   * el ensanchamiento de Asia o el cierre de Nueva York sin inventar precios.
   */
  spreadBySession: sessionSpreadSchema.optional(),
  /** Swap/funding diario en % del notional. Negativo = abono. */
  swapLongPctPerDay: z.number().min(-10).max(10).optional(),
  swapShortPctPerDay: z.number().min(-10).max(10).optional(),
});

export const timeFilterSchema = z.object({
  enabled: z.boolean().default(false),
  /** Días ISO permitidos: 1 = lunes … 7 = domingo. */
  days: z
    .array(z.number().int().min(1).max(7))
    .max(7)
    .default([1, 2, 3, 4, 5]),
  /** Ventana UTC; si start > end, cruza la medianoche. */
  startHourUtc: z.number().int().min(0).max(23).default(0),
  endHourUtc: z.number().int().min(0).max(23).default(23),
  /** Si hay sesiones, además de la ventana horaria debe coincidir una. */
  sessions: z.array(sessionSchema).max(5).default([]),
});

export const strategySchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  name: z.string().min(1).max(80),
  description: z.string().max(500).default(""),
  /** Modelo de bot elegido en el laboratorio. Opcional para no romper JSON antiguos. */
  model: tradingModelSchema.optional(),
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
  /** Filtro de horario para abrir operaciones (las salidas siempre se permiten). */
  timeFilter: timeFilterSchema.optional(),
});

export type IndicatorKind = (typeof indicatorKinds)[number];
export type TradingModel = (typeof tradingModels)[number];
export type IndicatorSpec = z.infer<typeof indicatorSchema>;
export type Strategy = z.infer<typeof strategySchema>;
export type StrategyInput = z.input<typeof strategySchema>;
export type MarketSymbol = { market: Market; timeframe: Timeframe };

/** Valores por defecto del riesgo; el editor y los ejemplos parten de aquí. */
export const DEFAULT_RISK: Strategy["risk"] = {
  positionSizePct: 100,
  sizingMode: "equityPct",
  riskPerTradePct: 1,
  maxLeverage: 1,
  stopLossPct: 2,
  takeProfitPct: 4,
  maxBarsInTrade: null,
  stopLossMode: "percent",
  stopLossAtrPeriod: 14,
  stopLossAtrMultiple: 2,
  stopLossLookback: 10,
  stopLossBufferPct: 0.05,
  takeProfitMode: "percent",
  takeProfitAtrPeriod: 14,
  takeProfitAtrMultiple: 3,
  takeProfitLookback: 10,
  takeProfitBufferPct: 0.05,
  trailingMode: "none",
  trailingPct: 1,
  trailingAtrPeriod: 14,
  trailingAtrMultiple: 1.5,
  trailingActivationPct: 0,
  trailingTakeProfitMode: "none",
  trailingTakeProfitPct: 2,
  trailingTakeProfitAtrPeriod: 14,
  trailingTakeProfitAtrMultiple: 3,
  trailingTakeProfitActivationPct: 0,
  breakevenEnabled: false,
  breakevenTriggerPct: 1,
  breakevenOffsetPct: 0.05,
};

export const DEFAULT_COSTS: Strategy["costs"] = {
  spreadPct: 0.02,
  commissionPct: 0,
  slippagePct: 0.005,
  spreadBySession: {
    asia: 1,
    london: 1,
    overlap: 1,
    newYork: 1,
    offHours: 1,
  },
  swapLongPctPerDay: 0,
  swapShortPctPerDay: 0,
};

export const DEFAULT_TIME_FILTER: NonNullable<Strategy["timeFilter"]> = {
  enabled: false,
  days: [1, 2, 3, 4, 5],
  startHourUtc: 0,
  endHourUtc: 23,
  sessions: [],
};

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
        if (operand.type === "higherTimeframe") {
          if (
            TIMEFRAME_MINUTES[operand.timeframe] <=
            TIMEFRAME_MINUTES[strategy.timeframe]
          ) {
            errors.push(
              `${label}: la temporalidad ${operand.timeframe} debe ser mayor que ${strategy.timeframe}`,
            );
          }
          if (
            operand.source === "indicator" &&
            (!operand.indicatorId || !ids.has(operand.indicatorId))
          ) {
            errors.push(
              `${label}: condición multi-temporalidad sin indicador válido`,
            );
          }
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
