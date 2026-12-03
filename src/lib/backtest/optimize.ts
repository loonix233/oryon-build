import { runBacktest } from "@/lib/backtest/engine";
import type { BacktestMetrics } from "@/lib/backtest/types";
import type { Candle } from "@/lib/market/types";
import type { Strategy } from "@/lib/strategy/schema";

/**
 * Optimización de parámetros por búsqueda en rejilla.
 *
 * Se ejecuta el mismo motor determinista para cada combinación. No es una
 * promesa de rentabilidad: el ranking es in-sample y sirve para explorar el
 * espacio de parámetros, no para elegir el ganador del futuro.
 */

export const MAX_OPTIMIZE_AXES = 6;
export const MAX_OPTIMIZE_VALUES = 12;
export const MAX_OPTIMIZE_COMBINATIONS = 300;
export const MAX_OPTIMIZE_RESULTS = 12;

export const OPTIMIZE_OBJECTIVES = [
  "balanced",
  "netProfit",
  "profitFactor",
  "sharpe",
  "winRate",
  "quality",
] as const;

export type OptimizeObjective = (typeof OPTIMIZE_OBJECTIVES)[number];

export interface OptimizeAxis {
  /** `indicator:<id>` o una clave de riesgo. */
  key: string;
  /** Valores ordenados y sin duplicados. */
  values: number[];
}

export interface OptimizeCandidate {
  params: Record<string, number>;
  metrics: BacktestMetrics;
  score: number;
  /** Métricas en la parte reciente que no se usó para elegir los parámetros. */
  validation?: BacktestMetrics;
  /** Ventana intermedia, también fuera de la optimización. */
  validationMiddle?: BacktestMetrics;
  /** true si también gana dinero en esa parte reciente. */
  validated?: boolean;
  /** Métricas sobre toda la muestra, que es lo que ve el usuario. */
  full?: BacktestMetrics;
}

export interface OptimizeResult {
  objective: OptimizeObjective;
  /** Combinaciones evaluadas. */
  combinations: number;
  /** Combinaciones descartadas por no generar operaciones. */
  discarded: number;
  results: OptimizeCandidate[];
  baseline: { metrics: BacktestMetrics; score: number };
  /** Presente si se reservó una parte de las velas para validar. */
  validation?: { split: number; bars: number };
}

export interface OptimizeOptions {
  objective?: OptimizeObjective;
  /** Número máximo de candidatos devueltos. */
  top?: number;
  /**
   * Fracción de velas recientes reservada para validar (0.3 = 30 %). Los
   * parámetros se eligen solo con el resto y luego se comprueban ahí.
   */
  validationSplit?: number;
  /**
   * 1 = una ventana reciente (más win rate mostrado).
   * 2 = dos ventanas (más exigente, menos sobreajuste).
   */
  validationWindows?: 1 | 2;
}

interface Bounds {
  min: number;
  max: number;
  integer: boolean;
}

const RISK_BOUNDS: Record<string, Bounds> = {
  stopLossPct: { min: 0, max: 100, integer: false },
  takeProfitPct: { min: 0, max: 100, integer: false },
  stopLossAtrMultiple: { min: 0.1, max: 20, integer: false },
  takeProfitAtrMultiple: { min: 0.1, max: 20, integer: false },
  trailingAtrMultiple: { min: 0.1, max: 20, integer: false },
  trailingPct: { min: 0.01, max: 100, integer: false },
  breakevenTriggerPct: { min: 0, max: 100, integer: false },
  maxBarsInTrade: { min: 1, max: 10_000, integer: true },
};

const NO_TRADES_SCORE = -1_000_000_000;

export function isOptimizeObjective(
  value: unknown,
): value is OptimizeObjective {
  return (
    typeof value === "string" &&
    (OPTIMIZE_OBJECTIVES as readonly string[]).includes(value)
  );
}

export function objectiveLabel(objective: OptimizeObjective): string {
  switch (objective) {
    case "netProfit":
      return "Retorno neto";
    case "profitFactor":
      return "Profit factor";
    case "sharpe":
      return "Sharpe";
    case "winRate":
      return "Win rate";
    case "quality":
      return "Calidad (win rate + beneficio)";
    default:
      return "Equilibrado";
  }
}

/**
 * Aplica una combinación sobre una copia de la estrategia. El original no se
 * toca: sirve tanto en el servidor como en el cliente.
 */
export function applyOptimization(
  strategy: Strategy,
  params: Record<string, number>,
): Strategy {
  const next = JSON.parse(JSON.stringify(strategy)) as Strategy;

  for (const [key, value] of Object.entries(params)) {
    if (key.startsWith("indicator:")) {
      const id = key.slice("indicator:".length);
      next.indicators = next.indicators.map((indicator) =>
        indicator.id === id ? { ...indicator, period: value } : indicator,
      );
    } else if (key === "stopLossPct") {
      next.risk.stopLossPct = value;
    } else if (key === "takeProfitPct") {
      next.risk.takeProfitPct = value;
    } else if (key === "stopLossAtrMultiple") {
      next.risk.stopLossAtrMultiple = value;
    } else if (key === "takeProfitAtrMultiple") {
      next.risk.takeProfitAtrMultiple = value;
    } else if (key === "trailingAtrMultiple") {
      next.risk.trailingAtrMultiple = value;
    } else if (key === "trailingPct") {
      next.risk.trailingPct = value;
    } else if (key === "breakevenTriggerPct") {
      next.risk.breakevenTriggerPct = value;
    } else if (key === "maxBarsInTrade") {
      next.risk.maxBarsInTrade = value;
    }
  }

  return next;
}

function boundsFor(
  strategy: Strategy,
  key: string,
): Bounds | null {
  if (key.startsWith("indicator:")) {
    const id = key.slice("indicator:".length);
    return strategy.indicators.some((indicator) => indicator.id === id)
      ? { min: 1, max: 500, integer: true }
      : null;
  }

  return RISK_BOUNDS[key] ?? null;
}

/**
 * Valida los ejes que llegan de la interfaz. Devuelve valores limpios y
 * ordenados, y rechaza combinaciones desmesuradas antes de ejecutar nada.
 */
export function validateOptimizeAxes(
  strategy: Strategy,
  input: unknown,
): { ok: true; axes: OptimizeAxis[] } | { ok: false; errors: string[] } {
  if (!Array.isArray(input) || input.length === 0) {
    return { ok: false, errors: ["Selecciona al menos un parámetro."] };
  }

  if (input.length > MAX_OPTIMIZE_AXES) {
    return {
      ok: false,
      errors: [`Como máximo se pueden optimizar ${MAX_OPTIMIZE_AXES} parámetros.`],
    };
  }

  const errors: string[] = [];
  const axes: OptimizeAxis[] = [];
  const seen = new Set<string>();

  for (const raw of input) {
    if (!raw || typeof raw !== "object") {
      errors.push("Cada eje debe ser un objeto con key y values.");
      continue;
    }

    const { key, values } = raw as { key?: unknown; values?: unknown };

    if (typeof key !== "string" || key.length === 0) {
      errors.push("Cada eje necesita una clave.");
      continue;
    }

    if (seen.has(key)) {
      errors.push(`El parámetro "${key}" está repetido.`);
      continue;
    }

    seen.add(key);

    const bounds = boundsFor(strategy, key);

    if (!bounds) {
      errors.push(`Parámetro no permitido: "${key}".`);
      continue;
    }

    if (!Array.isArray(values) || values.length < 2) {
      errors.push(`"${key}": hacen falta al menos 2 valores.`);
      continue;
    }

    if (values.length > MAX_OPTIMIZE_VALUES) {
      errors.push(`"${key}": máximo ${MAX_OPTIMIZE_VALUES} valores.`);
      continue;
    }

    const clean: number[] = [];
    let invalid = false;

    for (const value of values) {
      if (typeof value !== "number" || !Number.isFinite(value)) {
        errors.push(`"${key}": todos los valores deben ser números.`);
        invalid = true;
        break;
      }

      if (bounds.integer && !Number.isInteger(value)) {
        errors.push(`"${key}": debe ser un número entero.`);
        invalid = true;
        break;
      }

      if (value < bounds.min || value > bounds.max) {
        errors.push(
          `"${key}": fuera de rango (${bounds.min}–${bounds.max}).`,
        );
        invalid = true;
        break;
      }

      clean.push(value);
    }

    if (invalid) continue;

    const unique = [...new Set(clean)].sort((a, b) => a - b);

    if (unique.length < 2) {
      errors.push(`"${key}": los valores deben ser distintos.`);
      continue;
    }

    axes.push({ key, values: unique });
  }

  if (errors.length > 0) return { ok: false, errors };

  const combinations = axes.reduce(
    (total, axis) => total * axis.values.length,
    1,
  );

  if (combinations > MAX_OPTIMIZE_COMBINATIONS) {
    return {
      ok: false,
      errors: [
        `Son ${combinations} combinaciones; el máximo es ${MAX_OPTIMIZE_COMBINATIONS}. Reduce los rangos o amplía el paso.`,
      ],
    };
  }

  return { ok: true, axes };
}

/**
 * Puntúa una ejecución. Las combinaciones sin operaciones quedan al final:
 * una estrategia que no hace nada no debe ganar a una que pierde poco.
 */
export function scoreMetrics(
  metrics: BacktestMetrics,
  objective: OptimizeObjective,
): number {
  if (metrics.totalTrades === 0) return NO_TRADES_SCORE;

  switch (objective) {
    case "netProfit":
      return metrics.netProfitPct;
    case "profitFactor":
      return metrics.profitFactor ?? (metrics.grossProfit > 0 ? 999 : 0);
    case "sharpe":
      return metrics.sharpe ?? -999;
    case "winRate":
      return winRateScore(metrics);
    case "quality":
      return qualityScore(metrics);
    default:
      return metrics.netProfitPct - metrics.maxDrawdownPct * 1.5;
  }
}

/** Muestra mínima para que un win rate alto no sea fruto de unas pocas operaciones. */
const MIN_SCORED_TRADES = 20;
/** En el objetivo de aciertos se permite una muestra algo menor. */
const MIN_WIN_RATE_TRADES = 12;

function samplePenalty(metrics: BacktestMetrics): number {
  return Math.max(0, MIN_SCORED_TRADES - metrics.totalTrades) * 15;
}

function winRateSamplePenalty(metrics: BacktestMetrics): number {
  return Math.max(0, MIN_WIN_RATE_TRADES - metrics.totalTrades) * 8;
}

/**
 * Prioriza el porcentaje de aciertos, pero exige beneficio positivo: una
 * estrategia con 80 % de win rate y pérdidas netas no debe ganar a una con
 * 60 % y beneficio. El drawdown también resta.
 */
function winRateScore(metrics: BacktestMetrics): number {
  const win = Math.max(0, Math.min(metrics.winRatePct, 100));
  const pf = Math.max(0, Math.min(metrics.profitFactor ?? 0, 5));
  const profit = Math.max(-10, Math.min(metrics.netProfitPct, 30));
  const lossPenalty = metrics.netProfitPct <= 0 ? 200 : 0;
  return (
    win * 1.6 +
    pf * 4 +
    profit * 0.3 -
    Math.max(0, metrics.maxDrawdownPct) * 1.5 -
    winRateSamplePenalty(metrics) -
    lossPenalty
  );
}

/**
 * Equilibrio con sesgo a win rate: busca aciertos altos sin renunciar a que la
 * estrategia gane dinero y sin castigar en exceso operaciones con beneficio
 * modesto. Sigue siendo una medida in-sample, no una promesa.
 */
function qualityScore(metrics: BacktestMetrics): number {
  const win = Math.max(0, Math.min(metrics.winRatePct, 100));
  const pf = Math.max(0, Math.min(metrics.profitFactor ?? 0, 5));
  const profit = Math.max(-25, Math.min(metrics.netProfitPct, 60));
  const lossPenalty = metrics.netProfitPct <= 0 ? 150 : 0;
  return (
    win * 1.25 +
    pf * 10 +
    profit * 0.8 -
    Math.max(0, metrics.maxDrawdownPct) * 1.2 -
    samplePenalty(metrics) -
    lossPenalty
  );
}

function* combinations(
  axes: OptimizeAxis[],
): Generator<Record<string, number>> {
  const indices = new Array<number>(axes.length).fill(0);

  while (true) {
    const params: Record<string, number> = {};

    for (let index = 0; index < axes.length; index += 1) {
      params[axes[index].key] = axes[index].values[indices[index]];
    }

    yield params;

    let position = axes.length - 1;

    while (
      position >= 0 &&
      indices[position] === axes[position].values.length - 1
    ) {
      indices[position] = 0;
      position -= 1;
    }

    if (position < 0) return;
    indices[position] += 1;
  }
}

function compareCandidates(
  a: OptimizeCandidate,
  b: OptimizeCandidate,
): number {
  if (b.score !== a.score) return b.score - a.score;
  if (b.metrics.netProfitPct !== a.metrics.netProfitPct) {
    return b.metrics.netProfitPct - a.metrics.netProfitPct;
  }
  if (a.metrics.maxDrawdownPct !== b.metrics.maxDrawdownPct) {
    return a.metrics.maxDrawdownPct - b.metrics.maxDrawdownPct;
  }
  return JSON.stringify(a.params).localeCompare(JSON.stringify(b.params));
}

export function optimizeStrategy(
  strategy: Strategy,
  candles: Candle[],
  axes: OptimizeAxis[],
  options: OptimizeOptions = {},
): OptimizeResult {
  const objective = options.objective ?? "balanced";
  const top = Math.max(1, options.top ?? MAX_OPTIMIZE_RESULTS);
  const split = Math.max(0, Math.min(options.validationSplit ?? 0, 0.5));
  const windows = options.validationWindows === 2 ? 2 : 1;
  const useValidation = split > 0 && candles.length >= 120;
  const trainEnd = useValidation
    ? Math.floor(candles.length * (1 - split))
    : candles.length;
  // Con dos ventanas la parte reservada se divide; con una se valida seguido.
  const middleEnd =
    useValidation && windows === 2
      ? trainEnd + Math.floor((candles.length - trainEnd) / 2)
      : trainEnd;
  const train = useValidation ? candles.slice(0, trainEnd) : candles;
  const middle =
    useValidation && windows === 2
      ? candles.slice(trainEnd, middleEnd)
      : [];
  const test = useValidation ? candles.slice(middleEnd) : [];

  const baselineRun = runBacktest(strategy, train, {
    maxTradesReturned: 1,
  });

  const candidates: OptimizeCandidate[] = [];
  let combinationsCount = 0;
  let discarded = 0;

  for (const params of combinations(axes)) {
    combinationsCount += 1;

    const candidate = applyOptimization(strategy, params);
    const run = runBacktest(candidate, train, { maxTradesReturned: 1 });

    if (run.metrics.totalTrades === 0) {
      discarded += 1;
      continue;
    }

    candidates.push({
      params,
      metrics: run.metrics,
      score: scoreMetrics(run.metrics, objective),
    });
  }

  candidates.sort(compareCandidates);

  let results = candidates;
  let validation: OptimizeResult["validation"];

  if (useValidation) {
    // Se eligen los mejores en el tramo antiguo y se comprueban en la parte
    // reciente. Con `validationWindows: 2` se exigen dos tramos; con 1 basta
    // el reciente, que es el modo que muestra más win rate.
    const shortlist = candidates.slice(0, Math.max(top * 3, 24));

    for (const candidate of shortlist) {
      const optimized = applyOptimization(strategy, candidate.params);
      const testRun = runBacktest(optimized, test, {
        maxTradesReturned: 1,
      });
      const fullRun = runBacktest(optimized, candles, {
        maxTradesReturned: 1,
      });

      const testScore = scoreMetrics(testRun.metrics, objective);
      candidate.validation = testRun.metrics;
      candidate.full = fullRun.metrics;

      if (windows === 2) {
        const middleRun = runBacktest(optimized, middle, {
          maxTradesReturned: 1,
        });
        const middleScore = scoreMetrics(middleRun.metrics, objective);
        const validated =
          middleRun.metrics.totalTrades >= 3 &&
          testRun.metrics.totalTrades >= 3 &&
          middleRun.metrics.netProfitPct > 0 &&
          testRun.metrics.netProfitPct > 0;

        candidate.validationMiddle = middleRun.metrics;
        candidate.validated = validated;
        candidate.score =
          candidate.score * 0.25 +
          middleScore * 0.35 +
          testScore * 0.4 +
          (validated ? 30 : -150);
      } else {
        const validated =
          testRun.metrics.totalTrades >= 5 &&
          testRun.metrics.netProfitPct > 0;

        candidate.validated = validated;
        candidate.score =
          candidate.score * 0.35 +
          testScore * 0.65 +
          (validated ? 25 : -120);
      }
    }

    shortlist.sort(compareCandidates);
    results = shortlist;
    validation = {
      split,
      bars: windows === 2 ? middle.length + test.length : test.length,
    };
  }

  return {
    objective,
    combinations: combinationsCount,
    discarded,
    results: results.slice(0, top),
    baseline: {
      metrics: baselineRun.metrics,
      score: scoreMetrics(baselineRun.metrics, objective),
    },
    validation,
  };
}
