import { runBacktest } from "@/lib/backtest/engine";
import {
  applyOptimization,
  optimizeStrategy,
  scoreMetrics,
  type OptimizeAxis,
  type OptimizeCandidate,
  type OptimizeObjective,
} from "@/lib/backtest/optimize";
import type { BacktestMetrics } from "@/lib/backtest/types";
import type { Candle } from "@/lib/market/types";
import type { Strategy } from "@/lib/strategy/schema";

/**
 * Optimización walk-forward.
 *
 * En cada tramo se eligen los parámetros con los datos disponibles hasta ese
 * momento y se miden en el tramo siguiente, que el optimizador no ha visto. Es
 * la forma honesta de comprobar si el ranking in-sample sobrevive: si el
 * resultado out-of-sample se desinfla, el ganador era sobreajuste.
 */

export const MIN_WF_OPT_SEGMENT_BARS = 120;
export const MIN_WF_OPT_FOLDS = 2;
export const MAX_WF_OPT_FOLDS = 4;

export interface WalkForwardOptimizeFold {
  index: number;
  trainFrom: number;
  trainTo: number;
  testFrom: number;
  testTo: number;
  trainBars: number;
  testBars: number;
  /** Mejor combinación del entrenamiento; `null` si ninguna operó. */
  params: Record<string, number> | null;
  train: { metrics: BacktestMetrics; score: number } | null;
  test: { metrics: BacktestMetrics; score: number } | null;
  /** Estrategia actual (sin reoptimizar) en el mismo tramo de prueba. */
  baselineTest: { metrics: BacktestMetrics; score: number };
  skippedReason?: string;
}

export interface WalkForwardOptimizeResult {
  objective: OptimizeObjective;
  requestedFolds: number;
  usedFolds: number;
  combinationsPerFold: number;
  totalRuns: number;
  folds: WalkForwardOptimizeFold[];
  /** Tramos de prueba con retorno positivo. */
  profitableFolds: number;
  medianTestPct: number;
  worstTestPct: number;
  bestTestPct: number;
  /** Retorno out-of-sample encadenado (interés compuesto entre tramos). */
  compoundedTestPct: number;
  medianBaselinePct: number;
  compoundedBaselinePct: number;
  /** Tramos en los que la reoptimización superó a la estrategia actual. */
  beatsBaselineFolds: number;
  /**
   * Proxy de probabilidad de sobreajuste (0..100): porcentaje de tramos de
   * prueba en los que reoptimizar NO superó a mantener los parámetros base.
   * No es el CSCV formal (haría falta una matriz de todas las configuraciones),
   * pero mide lo importante: si el ranking in-sample generaliza o no.
   */
  pboProxyPct: number;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

function compounded(values: number[]): number {
  return (values.reduce((total, value) => total * (1 + value / 100), 1) - 1) * 100;
}

function combinationsCount(axes: OptimizeAxis[]): number {
  return axes.reduce((total, axis) => total * axis.values.length, 1);
}

function summary(
  metrics: BacktestMetrics,
  score: number,
): { metrics: BacktestMetrics; score: number } {
  return { metrics, score };
}

export function walkForwardOptimize(
  strategy: Strategy,
  candles: Candle[],
  axes: OptimizeAxis[],
  options: { objective?: OptimizeObjective; folds?: number } = {},
): WalkForwardOptimizeResult {
  const objective = options.objective ?? "balanced";
  const requestedFolds = Math.min(
    Math.max(Math.trunc(options.folds ?? 3), MIN_WF_OPT_FOLDS),
    MAX_WF_OPT_FOLDS,
  );

  // Con N tramos de prueba hacen falta N + 1 segmentos: el primero solo
  // entrena. Se recorta el número de tramos si la muestra no da para tanto.
  const maxByBars =
    Math.floor(candles.length / MIN_WF_OPT_SEGMENT_BARS) - 1;
  const plannedFolds = Math.max(0, Math.min(requestedFolds, maxByBars));

  const perFold = combinationsCount(axes);
  const folds: WalkForwardOptimizeFold[] = [];

  if (plannedFolds > 0) {
    const segments = plannedFolds + 1;
    const size = Math.floor(candles.length / segments);

    for (let index = 0; index < plannedFolds; index += 1) {
      const trainEnd = (index + 1) * size;
      const testEnd =
        index === plannedFolds - 1 ? candles.length : (index + 2) * size;

      const train = candles.slice(0, trainEnd);
      const test = candles.slice(trainEnd, testEnd);

      const baselineRun = runBacktest(strategy, test, {
        maxTradesReturned: 1,
      });

      const optimized = optimizeStrategy(strategy, train, axes, {
        objective,
        top: 1,
      });
      const best: OptimizeCandidate | undefined = optimized.results[0];

      const base: WalkForwardOptimizeFold = {
        index: index + 1,
        trainFrom: train[0].time,
        trainTo: train[train.length - 1].time,
        testFrom: test[0].time,
        testTo: test[test.length - 1].time,
        trainBars: train.length,
        testBars: test.length,
        params: null,
        train: null,
        test: null,
        baselineTest: summary(
          baselineRun.metrics,
          scoreMetrics(baselineRun.metrics, objective),
        ),
      };

      if (!best) {
        folds.push({
          ...base,
          skippedReason:
            "Ninguna combinación generó operaciones en el entrenamiento.",
        });
        continue;
      }

      const candidate = applyOptimization(strategy, best.params);
      const testRun = runBacktest(candidate, test, {
        maxTradesReturned: 1,
      });

      folds.push({
        ...base,
        params: best.params,
        train: summary(best.metrics, best.score),
        test: summary(
          testRun.metrics,
          scoreMetrics(testRun.metrics, objective),
        ),
      });
    }
  }

  const valid = folds.filter(
    (fold): fold is WalkForwardOptimizeFold & {
      test: { metrics: BacktestMetrics; score: number };
    } => fold.test !== null,
  );

  const testReturns = valid.map((fold) => fold.test.metrics.netProfitPct);
  const baselineReturns = valid.map(
    (fold) => fold.baselineTest.metrics.netProfitPct,
  );
  const beatsBaselineFolds = valid.filter(
    (fold) =>
      fold.test.metrics.netProfitPct > fold.baselineTest.metrics.netProfitPct,
  ).length;
  const pboProxyPct =
    valid.length > 0
      ? ((valid.length - beatsBaselineFolds) / valid.length) * 100
      : 0;

  return {
    objective,
    requestedFolds,
    usedFolds: valid.length,
    combinationsPerFold: perFold,
    totalRuns: perFold * plannedFolds,
    folds,
    profitableFolds: testReturns.filter((value) => value > 0).length,
    medianTestPct: median(testReturns),
    worstTestPct:
      testReturns.length > 0 ? Math.min(...testReturns) : 0,
    bestTestPct:
      testReturns.length > 0 ? Math.max(...testReturns) : 0,
    compoundedTestPct: compounded(testReturns),
    medianBaselinePct: median(baselineReturns),
    compoundedBaselinePct: compounded(baselineReturns),
    beatsBaselineFolds,
    pboProxyPct,
  };
}
