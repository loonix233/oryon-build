import {
  MAX_OPTIMIZE_AXES,
  MAX_OPTIMIZE_COMBINATIONS,
} from "@/lib/backtest/optimize";
import { INDICATOR_META } from "@/lib/strategy/indicator-meta";
import type { Strategy } from "@/lib/strategy/schema";

/**
 * Ejes de optimización para el modo fácil.
 *
 * El objetivo es mover los parámetros que de verdad usa la plantilla (ATR,
 * porcentajes, velas máximas y periodos) y dejar fuera los que no aplican. Así
 * el buscador no pierde combinaciones tocando un stop que el motor ignora.
 */
export interface EasyOptimizeAxis {
  key: string;
  values: number[];
}

interface AxisOptions {
  min: number;
  max: number;
  integer?: boolean;
}

function scaled(
  base: number,
  factors: number[],
  { min, max, integer = false }: AxisOptions,
): number[] {
  const safe = Number.isFinite(base) && base > 0 ? base : 1;
  return [
    ...new Set(
      factors
        .map((factor) => {
          const raw = safe * factor;
          const bounded = Math.min(max, Math.max(min, raw));
          return integer ? Math.round(bounded) : Number(bounded.toFixed(4));
        })
        .filter((value) => value >= min && value <= max),
    ),
  ].sort((a, b) => a - b);
}

function pushAxis(
  axes: EasyOptimizeAxis[],
  key: string,
  values: number[],
): void {
  if (values.length >= 2) axes.push({ key, values });
}

function combinationsOf(axes: EasyOptimizeAxis[]): number {
  return axes.reduce((total, axis) => total * axis.values.length, 1);
}

/** Recorta valores o ejes hasta caber en el límite de la API. */
function trimAxes(axes: EasyOptimizeAxis[]): EasyOptimizeAxis[] {
  const next = axes.slice(0, MAX_OPTIMIZE_AXES);

  while (combinationsOf(next) > MAX_OPTIMIZE_COMBINATIONS && next.length > 0) {
    const last = next[next.length - 1];
    if (last.values.length > 2) {
      last.values = [last.values[0], last.values[last.values.length - 1]];
    } else {
      next.pop();
    }
  }

  return next;
}

export function buildEasyAxes(strategy: Strategy): EasyOptimizeAxis[] {
  const axes: EasyOptimizeAxis[] = [];
  const risk = strategy.risk;

  // Stop y objetivo: solo el modo que el motor aplica de verdad.
  if (risk.stopLossMode === "atr") {
    pushAxis(
      axes,
      "stopLossAtrMultiple",
      scaled(risk.stopLossAtrMultiple, [0.7, 1, 1.4, 1.8], {
        min: 0.1,
        max: 20,
      }),
    );
  } else if (risk.stopLossMode === "percent" && risk.stopLossPct !== null) {
    pushAxis(
      axes,
      "stopLossPct",
      scaled(risk.stopLossPct, [0.6, 1, 1.5, 2], { min: 0.01, max: 100 }),
    );
  }

  if (risk.takeProfitMode === "atr") {
    pushAxis(
      axes,
      "takeProfitAtrMultiple",
      scaled(risk.takeProfitAtrMultiple, [0.5, 0.75, 1, 1.4], {
        min: 0.1,
        max: 20,
      }),
    );
  } else if (risk.takeProfitMode === "percent" && risk.takeProfitPct !== null) {
    pushAxis(
      axes,
      "takeProfitPct",
      scaled(risk.takeProfitPct, [0.5, 0.75, 1, 1.4], {
        min: 0.01,
        max: 100,
      }),
    );
  }

  // Periodos: hasta tres indicadores para no disparar las combinaciones.
  let indicatorAxes = 0;
  for (const indicator of strategy.indicators) {
    if (indicatorAxes >= 3) break;
    if (INDICATOR_META[indicator.kind].usesPeriod === false) continue;
    pushAxis(
      axes,
      `indicator:${indicator.id}`,
      scaled(indicator.period, [0.7, 1, 1.3, 1.6], {
        min: 1,
        max: 500,
        integer: true,
      }),
    );
    indicatorAxes += 1;
  }

  if (risk.maxBarsInTrade !== null) {
    pushAxis(
      axes,
      "maxBarsInTrade",
      scaled(risk.maxBarsInTrade, [0.5, 1, 1.5, 2], {
        min: 1,
        max: 10_000,
        integer: true,
      }),
    );
  }

  if (risk.trailingMode === "atr") {
    pushAxis(
      axes,
      "trailingAtrMultiple",
      scaled(risk.trailingAtrMultiple, [0.6, 1, 1.5], {
        min: 0.1,
        max: 20,
      }),
    );
  } else if (risk.trailingMode === "percent") {
    pushAxis(
      axes,
      "trailingPct",
      scaled(risk.trailingPct, [0.6, 1, 1.5], { min: 0.01, max: 100 }),
    );
  }

  if (risk.breakevenEnabled) {
    pushAxis(
      axes,
      "breakevenTriggerPct",
      scaled(risk.breakevenTriggerPct, [0.6, 1, 1.5], {
        min: 0.01,
        max: 100,
      }),
    );
  }

  return trimAxes(axes);
}

export interface EasyQualityCandidate {
  metrics: {
    totalTrades: number;
    winRatePct: number;
    netProfitPct: number;
  };
  score: number;
}

/** ¿Cumple el objetivo orientativo de la app? No garantiza nada en vivo. */
export const EASY_MIN_TRADES = 20;
export const EASY_WIN_RATE_MIN_TRADES = 12;
export const EASY_TARGET_WIN_RATE = 70;

export function meetsEasyQualityTarget(
  candidate: EasyQualityCandidate | null | undefined,
  minTrades = EASY_MIN_TRADES,
): boolean {
  if (!candidate) return false;
  const { totalTrades, winRatePct, netProfitPct } = candidate.metrics;
  return (
    totalTrades >= minTrades &&
    winRatePct >= EASY_TARGET_WIN_RATE &&
    netProfitPct > 0
  );
}

export function isProfitableCandidate(
  candidate: EasyQualityCandidate | null | undefined,
): boolean {
  return !!candidate && candidate.metrics.netProfitPct > 0;
}

/**
 * Elige el mejor candidato: primero el que alcanza el objetivo de calidad y,
 * si ninguno lo alcanza, el de mayor puntuación. Ambos se calculan con el
 * mismo objetivo en el servidor, así que son comparables.
 */
export function pickBetterCandidate<T extends EasyQualityCandidate>(
  current: T | null,
  alternative: T | null,
  minTrades = EASY_MIN_TRADES,
): T | null {
  if (!current) return alternative;
  if (!alternative) return current;

  const currentMeets = meetsEasyQualityTarget(current, minTrades);
  const alternativeMeets = meetsEasyQualityTarget(alternative, minTrades);
  if (currentMeets !== alternativeMeets) {
    return currentMeets ? current : alternative;
  }

  return alternative.score > current.score ? alternative : current;
}
