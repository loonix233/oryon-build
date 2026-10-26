import { runBacktest } from "@/lib/backtest/engine";
import {
  applyOptimization,
  type OptimizeAxis,
} from "@/lib/backtest/optimize";
import type { BacktestMetrics } from "@/lib/backtest/types";
import type { Candle } from "@/lib/market/types";
import type { Strategy } from "@/lib/strategy/schema";

/**
 * Mapa de sensibilidad de dos parámetros.
 *
 * Ejecuta la rejilla completa y devuelve las métricas de cada celda. La lectura
 * importante no es el máximo: es si alrededor del máximo hay una meseta o un
 * precipicio. Un óptimo rodeado de resultados malos suele ser ruido.
 */

export const SENSITIVITY_METRICS = [
  "netProfit",
  "maxDrawdown",
  "profitFactor",
  "sharpe",
  "balanced",
] as const;

export type SensitivityMetric = (typeof SENSITIVITY_METRICS)[number];

export const MAX_SENSITIVITY_VALUES = 12;
export const MAX_SENSITIVITY_CELLS = 144;

export interface SensitivityCell {
  x: number;
  y: number;
  xValue: number;
  yValue: number;
  metrics: BacktestMetrics;
  /** Valor mostrado según la métrica (puede ser nulo si no hay dato). */
  value: number | null;
  /** Puntuación comparable; mayor es mejor. `null` si no hubo operaciones. */
  score: number | null;
}

export interface SensitivityResult {
  metric: SensitivityMetric;
  x: { key: string; values: number[] };
  y: { key: string; values: number[] };
  /** Ordenadas por filas: y0x0, y0x1, …, y1x0, … */
  cells: SensitivityCell[];
  activeCells: number;
  totalCells: number;
  profitableCells: number;
  minValue: number | null;
  maxValue: number | null;
  medianValue: number | null;
  /** Porcentaje de celdas activas a medio camino entre la mediana y el mejor. */
  plateauPct: number;
  best: { x: number; y: number; value: number; score: number } | null;
}

export function isSensitivityMetric(
  value: unknown,
): value is SensitivityMetric {
  return (
    typeof value === "string" &&
    (SENSITIVITY_METRICS as readonly string[]).includes(value)
  );
}

export function sensitivityMetricLabel(metric: SensitivityMetric): string {
  switch (metric) {
    case "maxDrawdown":
      return "Drawdown";
    case "profitFactor":
      return "Profit factor";
    case "sharpe":
      return "Sharpe";
    case "balanced":
      return "Equilibrado";
    default:
      return "Retorno neto";
  }
}

function displayValue(
  metrics: BacktestMetrics,
  metric: SensitivityMetric,
): number | null {
  if (metrics.totalTrades === 0) return null;

  switch (metric) {
    case "maxDrawdown":
      return metrics.maxDrawdownPct;
    case "profitFactor":
      return metrics.profitFactor;
    case "sharpe":
      return metrics.sharpe;
    case "balanced":
      return metrics.netProfitPct - metrics.maxDrawdownPct * 1.5;
    default:
      return metrics.netProfitPct;
  }
}

function scoreFor(
  metrics: BacktestMetrics,
  metric: SensitivityMetric,
): number | null {
  if (metrics.totalTrades === 0) return null;

  switch (metric) {
    case "maxDrawdown":
      // Menos drawdown es mejor.
      return -metrics.maxDrawdownPct;
    case "profitFactor":
      return metrics.profitFactor ?? 0;
    case "sharpe":
      return metrics.sharpe ?? 0;
    case "balanced":
      return metrics.netProfitPct - metrics.maxDrawdownPct * 1.5;
    default:
      return metrics.netProfitPct;
  }
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

/**
 * Valida los dos ejes del mapa. Se apoya en las mismas reglas que el
 * optimizador y añade el límite de celdas.
 */
export function sensitivityAxes(
  axes: OptimizeAxis[],
): [OptimizeAxis, OptimizeAxis] | null {
  const [x, y] = axes;

  if (!x || !y) return null;
  if (
    x.values.length > MAX_SENSITIVITY_VALUES ||
    y.values.length > MAX_SENSITIVITY_VALUES
  ) {
    return null;
  }

  return [x, y];
}

export function computeSensitivity(
  strategy: Strategy,
  candles: Candle[],
  axes: [OptimizeAxis, OptimizeAxis],
  metric: SensitivityMetric,
): SensitivityResult {
  const [xAxis, yAxis] = axes;
  const cells: SensitivityCell[] = [];
  const values: number[] = [];
  const scores: number[] = [];
  let profitableCells = 0;
  let best: SensitivityResult["best"] = null;

  for (let y = 0; y < yAxis.values.length; y += 1) {
    for (let x = 0; x < xAxis.values.length; x += 1) {
      const params: Record<string, number> = {
        [xAxis.key]: xAxis.values[x],
        [yAxis.key]: yAxis.values[y],
      };

      const run = runBacktest(applyOptimization(strategy, params), candles, {
        maxTradesReturned: 1,
      });

      const value = displayValue(run.metrics, metric);
      const score = scoreFor(run.metrics, metric);

      if (value !== null) values.push(value);
      if (score !== null) scores.push(score);
      if (run.metrics.totalTrades > 0 && run.metrics.netProfitPct > 0) {
        profitableCells += 1;
      }

      if (
        score !== null &&
        value !== null &&
        (best === null || score > best.score)
      ) {
        best = { x, y, value, score };
      }

      cells.push({
        x,
        y,
        xValue: xAxis.values[x],
        yValue: yAxis.values[y],
        metrics: run.metrics,
        value,
        score,
      });
    }
  }

  const medianValue = median(values);
  const medianScore = median(scores);
  const top = best?.score ?? null;

  let plateauPct = 0;

  if (top !== null && medianScore !== null && scores.length > 0) {
    const edge = top - medianScore;

    if (edge > 0) {
      const half = medianScore + edge / 2;
      plateauPct =
        (scores.filter((score) => score >= half).length / scores.length) * 100;
    } else {
      plateauPct = 100;
    }
  }

  return {
    metric,
    x: { key: xAxis.key, values: xAxis.values },
    y: { key: yAxis.key, values: yAxis.values },
    cells,
    activeCells: values.length,
    totalCells: cells.length,
    profitableCells,
    minValue: values.length > 0 ? Math.min(...values) : null,
    maxValue: values.length > 0 ? Math.max(...values) : null,
    medianValue,
    plateauPct,
    best,
  };
}
