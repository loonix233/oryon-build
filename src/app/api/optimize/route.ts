import {
  MAX_OPTIMIZE_RESULTS,
  isOptimizeObjective,
  optimizeStrategy,
  validateOptimizeAxes,
  type OptimizeCandidate,
  type OptimizeObjective,
} from "@/lib/backtest/optimize";
import { heavyQueue, queueErrorResponse } from "@/lib/jobs/heavy-queue";
import { loadCandles, type DataSource } from "@/lib/market/data";
import type { Timeframe } from "@/lib/market/types";
import { limitCalculation } from "@/lib/rate-limit";

export const maxDuration = 60;
import { validateStrategy, type Strategy } from "@/lib/strategy/schema";

const MAX_BARS = 20_000;
const MAX_TIMEFRAMES = 3;
const TIMEFRAMES: ReadonlySet<string> = new Set([
  "1m",
  "5m",
  "15m",
  "1h",
  "4h",
  "1d",
]);

export async function POST(request: Request) {
  const limited = await limitCalculation(request, "optimize");
  if (limited) return limited;

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { ok: false, error: "El cuerpo de la petición no es JSON válido." },
      { status: 400 },
    );
  }

  const payload = body as {
    strategy?: unknown;
    bars?: unknown;
    dataSource?: unknown;
    axes?: unknown;
    objective?: unknown;
    timeframes?: unknown;
    validate?: unknown;
    strict?: unknown;
  };

  const validation = validateStrategy(payload.strategy);

  if (!validation.ok) {
    return Response.json(
      {
        ok: false,
        error: "Estrategia no válida.",
        issues: validation.errors,
      },
      { status: 422 },
    );
  }

  const strategy = validation.strategy;
  const axesValidation = validateOptimizeAxes(strategy, payload.axes);

  if (!axesValidation.ok) {
    return Response.json(
      { ok: false, error: "Parámetros no válidos.", issues: axesValidation.errors },
      { status: 422 },
    );
  }

  const requestedBars = Number(payload.bars ?? 1_500);
  const bars = Number.isFinite(requestedBars)
    ? Math.min(Math.max(Math.trunc(requestedBars), 300), MAX_BARS)
    : 1_500;

  const dataSource: DataSource =
    payload.dataSource === "synthetic" ? "synthetic" : "real";

  const objective: OptimizeObjective = isOptimizeObjective(payload.objective)
    ? payload.objective
    : "balanced";

  // Varias temporalidades en una sola petición: cuenta como un único cálculo
  // para el límite, en lugar de una llamada por temporalidad.
  const timeframes: Timeframe[] = Array.isArray(payload.timeframes)
    ? [
        ...new Set(
          payload.timeframes.filter(
            (item): item is Timeframe =>
              typeof item === "string" && TIMEFRAMES.has(item),
          ),
        ),
      ].slice(0, MAX_TIMEFRAMES)
    : [];
  const searchTimeframes: Timeframe[] =
    timeframes.length > 0 ? timeframes : [strategy.timeframe];

  const runs: Array<{
    timeframe: Timeframe;
    strategy: Strategy;
    loaded: Awaited<ReturnType<typeof loadCandles>>;
    result: ReturnType<typeof optimizeStrategy>;
  }> = [];

  for (const timeframe of searchTimeframes) {
    const variant: Strategy = { ...strategy, timeframe };
    const loaded = await loadCandles(
      {
        symbol: variant.symbol,
        market: variant.market,
        timeframe,
        bars,
      },
      dataSource,
    );

    if (loaded.candles.length < 30) continue;

    try {
      const result = await heavyQueue.run(() =>
        optimizeStrategy(variant, loaded.candles, axesValidation.axes, {
          objective,
          validationSplit: payload.validate === true ? 0.3 : 0,
          validationWindows: payload.strict === true ? 2 : 1,
        }),
      );
      runs.push({ timeframe, strategy: variant, loaded, result });
    } catch (error) {
      const queueError = queueErrorResponse(error);
      if (queueError) return queueError;
      throw error;
    }
  }

  if (runs.length === 0) {
    return Response.json(
      {
        ok: false,
        error: "Hacen falta al menos 30 velas para optimizar.",
      },
      { status: 422 },
    );
  }

  const primary = runs[0];
  const results: Array<OptimizeCandidate & { timeframe: Timeframe }> = runs
    .flatMap((run) =>
      run.result.results.map((candidate) => ({
        ...candidate,
        timeframe: run.timeframe,
      })),
    )
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_OPTIMIZE_RESULTS);

  return Response.json({
    ok: true,
    objective,
    combinations: runs.reduce((total, run) => total + run.result.combinations, 0),
    discarded: runs.reduce((total, run) => total + run.result.discarded, 0),
    results,
    baseline: primary.result.baseline,
    validation: primary.result.validation,
    timeframes: runs.map((run) => run.timeframe),
    barsUsed: primary.loaded.candles.length,
    dataSource: primary.loaded.source,
    provider: primary.loaded.provider,
    warnings: primary.loaded.warnings,
  });
}
