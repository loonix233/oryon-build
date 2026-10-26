import type { ChartCandle } from "@/lib/backtest/types";

/**
 * Seguimiento en papel de una propuesta del operador IA.
 *
 * No hay órdenes ni dinero: se comprueba, con las velas posteriores, si el
 * precio tocó la entrada y después el stop o el objetivo. Las reglas imitan al
 * motor de backtest: si una vela toca ambos, gana el stop.
 */

export type PaperAction = "long" | "short";

export type PaperStatus =
  | "open"
  | "entered"
  | "hit_target"
  | "hit_stop"
  | "expired";

export interface PaperPlan {
  action: PaperAction;
  entry: number;
  stop: number;
  target: number;
  /** Cierre de la última vela cuando se generó la propuesta. */
  lastClose: number;
  /** Hora de esa última vela, en milisegundos UTC. */
  lastBarTime: number;
}

export interface PaperResolution {
  status: PaperStatus;
  exitPrice: number | null;
  exitPct: number | null;
  enteredAt: number | null;
  resolvedAt: number | null;
}

export interface PaperOptions {
  /** Velas que se espera a que se toque la entrada. */
  entryTtlBars?: number;
  /** Velas máximas dentro de la operación antes de caducar. */
  tradeTtlBars?: number;
}

const DEFAULT_ENTRY_TTL_BARS = 48;
const DEFAULT_TRADE_TTL_BARS = 200;

function resultPct(
  action: PaperAction,
  entry: number,
  exit: number,
): number {
  const raw = action === "long" ? (exit - entry) / entry : (entry - exit) / entry;
  return raw * 100;
}

function entryTouched(
  plan: PaperPlan,
  candle: ChartCandle,
  breakout: boolean,
): boolean {
  if (plan.action === "long") {
    return breakout ? candle.high >= plan.entry : candle.low <= plan.entry;
  }

  return breakout ? candle.low <= plan.entry : candle.high >= plan.entry;
}

/**
 * `open` significa que aún no se ha tocado la entrada y quedan velas de
 * margen; `entered` que la operación está viva en papel.
 */
export function resolvePaperPlan(
  plan: PaperPlan,
  candles: ChartCandle[],
  options: PaperOptions = {},
): PaperResolution {
  const entryTtl = options.entryTtlBars ?? DEFAULT_ENTRY_TTL_BARS;
  const tradeTtl = options.tradeTtlBars ?? DEFAULT_TRADE_TTL_BARS;

  const future = candles
    .filter((candle) => candle.time > plan.lastBarTime)
    .sort((a, b) => a.time - b.time);

  const long = plan.action === "long";
  // Si la entrada está por encima del precio en un largo (o por debajo en un
  // corto), la orden es de ruptura; si está al otro lado, es una vuelta.
  const breakout = long
    ? plan.entry >= plan.lastClose
    : plan.entry <= plan.lastClose;

  let entryBar = -1;
  let enteredAt: number | null = null;

  for (let index = 0; index < future.length; index += 1) {
    const candle = future[index];

    if (entryBar < 0) {
      if (index >= entryTtl) {
        return {
          status: "expired",
          exitPrice: null,
          exitPct: null,
          enteredAt: null,
          resolvedAt: candle.time,
        };
      }

      if (!entryTouched(plan, candle, breakout)) continue;

      entryBar = index;
      enteredAt = candle.time;
    }

    const stopHit = long
      ? candle.low <= plan.stop
      : candle.high >= plan.stop;

    if (stopHit) {
      return {
        status: "hit_stop",
        exitPrice: plan.stop,
        exitPct: resultPct(plan.action, plan.entry, plan.stop),
        enteredAt,
        resolvedAt: candle.time,
      };
    }

    const targetHit = long
      ? candle.high >= plan.target
      : candle.low <= plan.target;

    if (targetHit) {
      return {
        status: "hit_target",
        exitPrice: plan.target,
        exitPct: resultPct(plan.action, plan.entry, plan.target),
        enteredAt,
        resolvedAt: candle.time,
      };
    }

    if (index - entryBar >= tradeTtl) {
      return {
        status: "expired",
        exitPrice: candle.close,
        exitPct: resultPct(plan.action, plan.entry, candle.close),
        enteredAt,
        resolvedAt: candle.time,
      };
    }
  }

  return {
    status: entryBar >= 0 ? "entered" : "open",
    exitPrice: null,
    exitPct: null,
    enteredAt,
    resolvedAt: null,
  };
}
