import {
  isOptimizeObjective,
  validateOptimizeAxes,
} from "@/lib/backtest/optimize";
import {
  MIN_WF_OPT_FOLDS,
  MIN_WF_OPT_SEGMENT_BARS,
  walkForwardOptimize,
} from "@/lib/backtest/walkforward-optimize";
import { heavyQueue, queueErrorResponse } from "@/lib/jobs/heavy-queue";
import { loadCandles, type DataSource } from "@/lib/market/data";
import { limitCalculation } from "@/lib/rate-limit";

export const maxDuration = 60;
import { validateStrategy } from "@/lib/strategy/schema";

const MAX_BARS = 20_000;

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
    folds?: unknown;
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

  const objective = isOptimizeObjective(payload.objective)
    ? payload.objective
    : "balanced";

  const loaded = await loadCandles(
    {
      symbol: strategy.symbol,
      market: strategy.market,
      timeframe: strategy.timeframe,
      bars,
    },
    dataSource,
  );

  const minimumBars = (MIN_WF_OPT_FOLDS + 1) * MIN_WF_OPT_SEGMENT_BARS;

  if (loaded.candles.length < minimumBars) {
    return Response.json(
      {
        ok: false,
        error: `Hacen falta al menos ${minimumBars} velas para validar walk-forward.`,
      },
      { status: 422 },
    );
  }

  let result;
  try {
    result = await heavyQueue.run(() =>
      walkForwardOptimize(strategy, loaded.candles, axesValidation.axes, {
        objective,
        folds: Number(payload.folds ?? 3),
      }),
    );
  } catch (error) {
    const queueError = queueErrorResponse(error);
    if (queueError) return queueError;
    throw error;
  }

  if (result.usedFolds === 0) {
    return Response.json(
      {
        ok: false,
        error:
          "La muestra no permite formar tramos de entrenamiento y prueba con operaciones.",
      },
      { status: 422 },
    );
  }

  return Response.json({
    ok: true,
    ...result,
    barsUsed: loaded.candles.length,
    dataSource: loaded.source,
    provider: loaded.provider,
    symbol: strategy.symbol,
    timeframe: strategy.timeframe,
    warnings: loaded.warnings,
  });
}
