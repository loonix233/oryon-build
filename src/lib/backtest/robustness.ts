import { runBacktest } from "@/lib/backtest/engine";
import type { Trade } from "@/lib/backtest/types";
import type { Candle } from "@/lib/market/types";
import type { Strategy } from "@/lib/strategy/schema";

/** Velas mínimas por tramo para que el walk-forward tenga sentido. */
export const MIN_FOLD_BARS = 120;
export const MIN_WALK_FORWARD_FOLDS = 2;
export const MAX_WALK_FORWARD_FOLDS = 6;

export interface WalkForwardFold {
  index: number;
  from: number;
  to: number;
  bars: number;
  netProfitPct: number;
  maxDrawdownPct: number;
  totalTrades: number;
  winRatePct: number;
}

export interface WalkForwardResult {
  folds: WalkForwardFold[];
  /** Tramos con retorno positivo. */
  profitableFolds: number;
  worstFoldPct: number;
  bestFoldPct: number;
  medianFoldPct: number;
}

export interface WalkForwardResponse extends WalkForwardResult {
  requestedFolds: number;
  usedFolds: number;
  barsUsed: number;
  dataSource: "real" | "synthetic";
  provider: string;
  symbol: string;
  timeframe: string;
  warnings: string[];
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

/**
 * Divide la muestra en tramos contiguos y ejecuta la misma estrategia en cada
 * uno. Sirve para ver si el resultado depende de un único periodo afortunado.
 *
 * Cada tramo recalcula sus indicadores desde cero, así que el primero pierde
 * el calentamiento previo. Es una limitación conocida y se avisa en la UI.
 */
export function walkForward(
  strategy: Strategy,
  candles: Candle[],
  requestedFolds: number,
): WalkForwardResult {
  const foldsCount = Math.min(
    Math.max(Math.trunc(requestedFolds), MIN_WALK_FORWARD_FOLDS),
    MAX_WALK_FORWARD_FOLDS,
  );

  const usable = Math.min(
    foldsCount,
    Math.max(Math.floor(candles.length / MIN_FOLD_BARS), 1),
  );
  const size = Math.floor(candles.length / usable);

  const folds: WalkForwardFold[] = [];

  for (let index = 0; index < usable; index += 1) {
    const start = index * size;
    const end = index === usable - 1 ? candles.length : start + size;
    const slice = candles.slice(start, end);
    if (slice.length < 2) continue;

    const result = runBacktest(strategy, slice);

    folds.push({
      index: index + 1,
      from: slice[0].time,
      to: slice[slice.length - 1].time,
      bars: slice.length,
      netProfitPct: result.metrics.netProfitPct,
      maxDrawdownPct: result.metrics.maxDrawdownPct,
      totalTrades: result.metrics.totalTrades,
      winRatePct: result.metrics.winRatePct,
    });
  }

  const returns = folds.map((fold) => fold.netProfitPct);

  return {
    folds,
    profitableFolds: returns.filter((value) => value > 0).length,
    worstFoldPct: returns.length > 0 ? Math.min(...returns) : 0,
    bestFoldPct: returns.length > 0 ? Math.max(...returns) : 0,
    medianFoldPct: median(returns),
  };
}

export interface MonteCarloOptions {
  simulations?: number;
  /** Semilla fija para que el resultado sea reproducible. */
  seed?: number;
  positionSizePct?: number;
}

export interface MonteCarloBin {
  from: number;
  to: number;
  count: number;
}

export interface MonteCarloResult {
  simulations: number;
  trades: number;
  p5Pct: number;
  p50Pct: number;
  p95Pct: number;
  probProfitPct: number;
  medianMaxDrawdownPct: number;
  worstPct: number;
  bestPct: number;
  histogram: MonteCarloBin[];
}

/** PRNG determinista (mulberry32). */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const position = (sorted.length - 1) * q;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  if (lower === upper) return sorted[lower];
  const weight = position - lower;
  return sorted[lower] * (1 - weight) + sorted[upper] * weight;
}

/**
 * Remuestrea las operaciones (bootstrap con reemplazo) para estimar cuánto del
 * resultado depende del orden concreto en que ocurrieron las operaciones.
 */
export function monteCarlo(
  trades: Trade[],
  initialEquity: number,
  options: MonteCarloOptions = {},
): MonteCarloResult | null {
  if (trades.length === 0) return null;

  const simulations = Math.min(
    Math.max(Math.trunc(options.simulations ?? 1_000), 200),
    5_000,
  );
  const positionSizePct = options.positionSizePct ?? 10;
  const rand = mulberry32(options.seed ?? 42);

  // Impacto de cada operación sobre el equity total, no sobre el nocional.
  // El motor ya rellena `returnPct` incluso con tamaño por riesgo; el cálculo
  // antiguo queda como respaldo para operaciones importadas.
  const returns = trades.map((trade) =>
    trade.returnPct !== 0
      ? trade.returnPct / 100
      : (trade.pnlPct / 100) * (positionSizePct / 100),
  );

  const finals: number[] = [];
  const drawdowns: number[] = [];

  for (let simulation = 0; simulation < simulations; simulation += 1) {
    let equity = initialEquity;
    let peak = initialEquity;
    let maxDrawdown = 0;

    for (let step = 0; step < returns.length; step += 1) {
      const sample = returns[Math.floor(rand() * returns.length)];
      equity *= 1 + sample;
      if (equity <= 0) {
        equity = 0;
        maxDrawdown = 100;
        break;
      }
      peak = Math.max(peak, equity);
      maxDrawdown = Math.max(maxDrawdown, ((peak - equity) / peak) * 100);
    }

    finals.push(((equity - initialEquity) / initialEquity) * 100);
    drawdowns.push(maxDrawdown);
  }

  const sorted = [...finals].sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  const bins = 18;
  const width = (max - min) / bins || 1;

  const histogram: MonteCarloBin[] = Array.from({ length: bins }, (_, index) => ({
    from: min + index * width,
    to: min + (index + 1) * width,
    count: 0,
  }));

  for (const value of finals) {
    const index = Math.min(
      bins - 1,
      Math.max(0, Math.floor((value - min) / width)),
    );
    histogram[index].count += 1;
  }

  return {
    simulations,
    trades: returns.length,
    p5Pct: quantile(sorted, 0.05),
    p50Pct: quantile(sorted, 0.5),
    p95Pct: quantile(sorted, 0.95),
    probProfitPct:
      (finals.filter((value) => value > 0).length / simulations) * 100,
    medianMaxDrawdownPct: quantile(
      [...drawdowns].sort((a, b) => a - b),
      0.5,
    ),
    worstPct: min,
    bestPct: max,
    histogram,
  };
}
