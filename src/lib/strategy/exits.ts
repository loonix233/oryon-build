import type { Candle } from "@/lib/market/types";
import type { Strategy } from "@/lib/strategy/schema";

/**
 * Cálculo de stops y objetivos.
 *
 * Una sola pieza para el backtest, el motor en vivo y el editor: si el stop se
 * calcula distinto en cada sitio, los resultados dejan de ser comparables.
 * Todo es determinista y no mira velas futuras.
 */

export type ExitSide = "long" | "short";

export interface ExitPlan {
  stopPrice: number | null;
  targetPrice: number | null;
  /** Notas legibles para explicar por qué se usó un patrón u otro. */
  notes: string[];
}

export interface ExitPlanInput {
  risk: Strategy["risk"];
  side: ExitSide;
  entry: number;
  candles: Candle[];
  index: number;
  /** Decimales del bróker. En backtest se deja sin redondear. */
  digits?: number;
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function clampDigits(digits: number | undefined): number | null {
  return digits === undefined ? null : Math.max(0, Math.min(8, Math.trunc(digits)));
}

/** Rango real de la vela `index` (incluye el hueco contra el cierre previo). */
export function trueRange(candles: Candle[], index: number): number {
  const candle = candles[index];
  if (!candle) return 0;
  const previous = candles[index - 1];
  if (!previous) return candle.high - candle.low;
  return Math.max(
    candle.high - candle.low,
    Math.abs(candle.high - previous.close),
    Math.abs(candle.low - previous.close),
  );
}

/**
 * ATR de Wilder en la vela `index`, usando solo velas cerradas hasta ella.
 * Devuelve `null` si aún no hay historial suficiente.
 */
export function atrAt(
  candles: Candle[],
  index: number,
  period: number,
): number | null {
  const safePeriod = Math.max(1, Math.trunc(period));
  if (index < safePeriod || index >= candles.length) return null;

  let atr = 0;
  for (let i = 1; i <= safePeriod; i += 1) {
    atr += trueRange(candles, i);
  }
  atr /= safePeriod;

  // Wilder suaviza el resto del historial para que el ATR no salte de golpe.
  for (let i = safePeriod + 1; i <= index; i += 1) {
    atr = (atr * (safePeriod - 1) + trueRange(candles, i)) / safePeriod;
  }

  return Number.isFinite(atr) && atr > 0 ? atr : null;
}

/** Último mínimo (largo) o máximo (corto) de las `lookback` velas previas. */
export function swingLevel(
  candles: Candle[],
  index: number,
  lookback: number,
  side: ExitSide,
): number | null {
  const to = Math.min(index - 1, candles.length - 1);
  const from = Math.max(0, to - Math.max(2, Math.trunc(lookback)) + 1);
  if (to < from) return null;

  let level = side === "long" ? Infinity : -Infinity;
  for (let i = from; i <= to; i += 1) {
    const candle = candles[i];
    if (side === "long") level = Math.min(level, candle.low);
    else level = Math.max(level, candle.high);
  }
  return Number.isFinite(level) ? level : null;
}

function fallbackDistance(
  risk: Strategy["risk"],
  kind: "stop" | "target",
  entry: number,
  candles: Candle[],
  index: number,
): number | null {
  const pct = kind === "stop" ? risk.stopLossPct : risk.takeProfitPct;
  if (pct !== null && pct > 0) return (entry * pct) / 100;

  const period = kind === "stop" ? risk.stopLossAtrPeriod : risk.takeProfitAtrPeriod;
  const multiple =
    kind === "stop" ? risk.stopLossAtrMultiple : risk.takeProfitAtrMultiple;
  const atr = atrAt(candles, index, period);
  return atr !== null ? atr * multiple : null;
}

function stopPriceFor(
  risk: Strategy["risk"],
  side: ExitSide,
  entry: number,
  candles: Candle[],
  index: number,
  notes: string[],
): number | null {
  if (risk.stopLossMode === "none") return null;

  const apply = (distance: number): number =>
    side === "long" ? entry - distance : entry + distance;

  if (risk.stopLossMode === "percent") {
    const pct = risk.stopLossPct;
    if (pct === null || pct <= 0) return null;
    return apply((entry * pct) / 100);
  }

  if (risk.stopLossMode === "atr") {
    const atr = atrAt(candles, index, risk.stopLossAtrPeriod);
    if (atr !== null) return apply(atr * risk.stopLossAtrMultiple);
    const fallback = fallbackDistance(risk, "stop", entry, candles, index);
    if (fallback !== null) {
      notes.push("Sin ATR suficiente: el stop usó el porcentaje de reserva.");
      return apply(fallback);
    }
    notes.push("Sin ATR ni porcentaje: la operación va sin stop.");
    return null;
  }

  // Swing: detrás del último mínimo (largo) o máximo (corto).
  const level = swingLevel(candles, index, risk.stopLossLookback, side);
  if (level !== null) {
    const buffered = side === "long"
      ? level * (1 - risk.stopLossBufferPct / 100)
      : level * (1 + risk.stopLossBufferPct / 100);
    const valid = side === "long" ? buffered < entry : buffered > entry;
    if (valid) return buffered;
  }

  const fallback = fallbackDistance(risk, "stop", entry, candles, index);
  if (fallback !== null) {
    notes.push("El swing no quedó detrás del precio: el stop usó el porcentaje de reserva.");
    return apply(fallback);
  }
  notes.push("Sin swing válido ni porcentaje: la operación va sin stop.");
  return null;
}

function targetPriceFor(
  risk: Strategy["risk"],
  side: ExitSide,
  entry: number,
  candles: Candle[],
  index: number,
  notes: string[],
): number | null {
  if (risk.takeProfitMode === "none") return null;

  const apply = (distance: number): number =>
    side === "long" ? entry + distance : entry - distance;

  if (risk.takeProfitMode === "percent") {
    const pct = risk.takeProfitPct;
    if (pct === null || pct <= 0) return null;
    return apply((entry * pct) / 100);
  }

  if (risk.takeProfitMode === "atr") {
    const atr = atrAt(candles, index, risk.takeProfitAtrPeriod);
    if (atr !== null) return apply(atr * risk.takeProfitAtrMultiple);
    const fallback = fallbackDistance(risk, "target", entry, candles, index);
    if (fallback !== null) {
      notes.push("Sin ATR suficiente: el objetivo usó el porcentaje de reserva.");
      return apply(fallback);
    }
    notes.push("Sin ATR ni porcentaje: la operación va sin objetivo.");
    return null;
  }

  // Swing: delante del último máximo (largo) o mínimo (corto).
  const level = swingLevel(
    candles,
    index,
    risk.takeProfitLookback,
    side === "long" ? "short" : "long",
  );
  if (level !== null) {
    const buffered = side === "long"
      ? level * (1 - risk.takeProfitBufferPct / 100)
      : level * (1 + risk.takeProfitBufferPct / 100);
    const valid = side === "long" ? buffered > entry : buffered < entry;
    if (valid) return buffered;
  }

  const fallback = fallbackDistance(risk, "target", entry, candles, index);
  if (fallback !== null) {
    notes.push("El swing no quedó delante del precio: el objetivo usó el porcentaje de reserva.");
    return apply(fallback);
  }
  notes.push("Sin swing válido ni porcentaje: la operación va sin objetivo.");
  return null;
}

/** Calcula el stop y el objetivo de una entrada en la vela `index`. */
export function buildExitPlan(input: ExitPlanInput): ExitPlan {
  const { risk, side, entry, candles, index, digits } = input;
  const notes: string[] = [];

  let stopPrice = stopPriceFor(risk, side, entry, candles, index, notes);
  let targetPrice = targetPriceFor(risk, side, entry, candles, index, notes);

  // Un stop en el lado equivocado del precio no protege nada.
  if (stopPrice !== null) {
    const valid = side === "long" ? stopPrice < entry : stopPrice > entry;
    if (!valid) {
      notes.push("El stop calculado no quedaba en el lado correcto: se descartó.");
      stopPrice = null;
    }
  }
  if (targetPrice !== null) {
    const valid = side === "long" ? targetPrice > entry : targetPrice < entry;
    if (!valid) {
      notes.push("El objetivo calculado no quedaba en el lado correcto: se descartó.");
      targetPrice = null;
    }
  }

  const decimals = clampDigits(digits);
  if (decimals !== null) {
    if (stopPrice !== null) stopPrice = round(stopPrice, decimals);
    if (targetPrice !== null) targetPrice = round(targetPrice, decimals);
  }

  return { stopPrice, targetPrice, notes };
}

function favorablePct(side: ExitSide, entry: number, price: number): number {
  if (entry <= 0) return 0;
  return side === "long"
    ? ((price - entry) / entry) * 100
    : ((entry - price) / entry) * 100;
}

function tighten(
  current: number | null,
  candidate: number,
  side: ExitSide,
): number {
  if (current === null) return candidate;
  return side === "long"
    ? Math.max(current, candidate)
    : Math.min(current, candidate);
}

export interface ManageStopInput {
  risk: Strategy["risk"];
  side: ExitSide;
  entry: number;
  /** Mejor cierre alcanzado desde la entrada (máximo en largo, mínimo en corto). */
  bestPrice: number;
  stopPrice: number | null;
  /** ATR actual para el trailing por volatilidad. */
  atr?: number | null;
  digits?: number;
}

/**
 * Aplica breakeven y trailing al stop. Solo lo aprieta: nunca lo aleja.
 * Se llama al cierre de cada vela, así que no hay información del futuro.
 */
export function manageStop(input: ManageStopInput): number | null {
  const { risk, side, entry, bestPrice, stopPrice, atr, digits } = input;
  let next = stopPrice;
  const moved = favorablePct(side, entry, bestPrice);

  if (
    risk.breakevenEnabled &&
    risk.breakevenTriggerPct > 0 &&
    moved >= risk.breakevenTriggerPct
  ) {
    const candidate = side === "long"
      ? entry * (1 + risk.breakevenOffsetPct / 100)
      : entry * (1 - risk.breakevenOffsetPct / 100);
    next = tighten(next, candidate, side);
  }

  if (risk.trailingMode !== "none") {
    const activation = risk.trailingActivationPct;
    if (activation <= 0 || moved >= activation) {
      let candidate: number | null = null;
      if (risk.trailingMode === "percent" && risk.trailingPct > 0) {
        candidate = side === "long"
          ? bestPrice * (1 - risk.trailingPct / 100)
          : bestPrice * (1 + risk.trailingPct / 100);
      } else if (
        risk.trailingMode === "atr" &&
        atr !== null &&
        atr !== undefined &&
        atr > 0
      ) {
        candidate = side === "long"
          ? bestPrice - atr * risk.trailingAtrMultiple
          : bestPrice + atr * risk.trailingAtrMultiple;
      }
      if (candidate !== null) next = tighten(next, candidate, side);
    }
  }

  if (next === null) return null;
  const decimals = clampDigits(digits);
  return decimals === null ? next : round(next, decimals);
}

export interface ManageTargetInput {
  risk: Strategy["risk"];
  side: ExitSide;
  entry: number;
  bestPrice: number;
  targetPrice: number | null;
  atr?: number | null;
  digits?: number;
}

export function manageTarget(input: ManageTargetInput): number | null {
  const { risk, side, entry, bestPrice, targetPrice, atr, digits } = input;
  if (targetPrice === null) return null;

  const mode = risk.trailingTakeProfitMode ?? "none";
  if (mode === "none") return targetPrice;

  const activation = risk.trailingTakeProfitActivationPct ?? 0;
  const moved = favorablePct(side, entry, bestPrice);
  if (activation > 0 && moved < activation) return targetPrice;

  let candidate: number | null = null;
  if (mode === "percent" && risk.trailingTakeProfitPct > 0) {
    candidate = side === "long"
      ? bestPrice * (1 + risk.trailingTakeProfitPct / 100)
      : bestPrice * (1 - risk.trailingTakeProfitPct / 100);
  } else if (
    mode === "atr" &&
    atr !== null &&
    atr !== undefined &&
    atr > 0
  ) {
    candidate = side === "long"
      ? bestPrice + atr * risk.trailingTakeProfitAtrMultiple
      : bestPrice - atr * risk.trailingTakeProfitAtrMultiple;
  }

  if (candidate === null) return targetPrice;

  const better = side === "long"
    ? candidate > targetPrice
    : candidate < targetPrice;
  if (!better) return targetPrice;

  const decimals = clampDigits(digits);
  return decimals === null ? candidate : round(candidate, decimals);
}

/** Mejor cierre entre la entrada y la vela actual, para el trailing. */
export function bestPriceSince(
  candles: Candle[],
  openedBarTime: Date | null,
  side: ExitSide,
  index: number,
): number | null {
  if (!openedBarTime) return null;
  const entryIndex = candles.findIndex(
    (candle) => candle.time >= openedBarTime.getTime(),
  );
  if (entryIndex < 0 || entryIndex > index) return null;

  let best = candles[entryIndex].close;
  for (let i = entryIndex; i <= index; i += 1) {
    best = side === "long"
      ? Math.max(best, candles[i].close)
      : Math.min(best, candles[i].close);
  }
  return best;
}

/** Texto corto para la descripción de la estrategia y los avisos del editor. */
export function exitModeLabel(mode: Strategy["risk"]["stopLossMode"]): string {
  switch (mode) {
    case "atr":
      return "ATR";
    case "swing":
      return "swing";
    case "none":
      return "sin stop";
    default:
      return "porcentaje";
  }
}
